'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'
import { Lock, Mail, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { strongPassword, getPasswordHint } from './password-rules'
import { useLocale } from '@/lib/i18n'

type Stage = 'email' | 'otp' | 'password' | 'done'

export default function ForgotPassword({ embedded = false, onBack }: { embedded?: boolean; onBack?: () => void } = {}) {
  const locale = useLocale()
  const en = locale === 'en'
  const passwordHint = getPasswordHint(locale)
  const [stage, setStage] = useState<Stage>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [token, setToken] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown === 0) return
    const timer = window.setTimeout(() => setCooldown(value => value - 1), 1000)

    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function post(action: string, body: object) {
    const response = await fetch(`/api/auth/password-reset/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(
        response.status === 503
          ? (en ? 'Service unavailable. Please try again later.' : 'Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.')
          : action === 'verify'
            ? (en ? 'Incorrect or expired code, or too many attempts.' : 'Mã không đúng, đã hết hạn hoặc quá số lần thử.')
            : action === 'complete'
              ? (en ? 'Reset session expired. Please request a new code.' : 'Phiên đặt lại đã hết hạn. Hãy yêu cầu mã mới.')
              : (en ? 'Unable to send request. Please try again.' : 'Không thể gửi yêu cầu. Vui lòng thử lại.')
      )
    }

    return result
  }

  async function requestCode() {
    if (busy || cooldown > 0) return
    setBusy(true)
    setError('')

    try {
      await post('request', { email: email.trim().toLowerCase() })
      setCooldown(60)
      setStage('otp')
      setNotice(
        en
          ? 'If an account matches this email, a 6-digit verification code has been sent. It expires in 5 minutes.'
          : 'Nếu email có tài khoản, mã 6 chữ số sẽ được gửi đến hộp thư. Mã có hiệu lực 5 phút.'
      )
    } catch (error) {
      setError(error instanceof Error ? error.message : (en ? 'Unable to send request.' : 'Không thể gửi yêu cầu.'))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    const validation: Record<string, string> = {}

    if (stage === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) validation.email = en ? 'Enter a valid email address.' : 'Nhập email hợp lệ.'
    if (stage === 'otp' && !/^[0-9]{6}$/.test(otp)) validation.otp = en ? 'Enter the full 6-digit code.' : 'Nhập đủ 6 chữ số.'

    if (stage === 'password') {
      if (!strongPassword(next)) validation.next = passwordHint
      if (next !== confirm) validation.confirm = en ? 'Password confirmation does not match.' : 'Xác nhận mật khẩu không khớp.'
    }

    setFieldErrors(validation)

    if (Object.keys(validation).length) {
      document.getElementById(Object.keys(validation)[0])?.focus()

      return
    }

    if (stage === 'email') {
      await requestCode()

      return
    }

    setBusy(true)

    try {
      if (stage === 'otp') {
        const result = await post('verify', { email: email.trim().toLowerCase(), otp })

        setToken(result.reset_token)
        setStage('password')
        setNotice(en ? 'Code verified. Please set your new password.' : 'Mã hợp lệ. Hãy đặt mật khẩu mới.')
      } else if (stage === 'password') {
        if (!strongPassword(next) || next !== confirm) throw new Error(en ? 'Password does not meet requirements or does not match.' : 'Mật khẩu chưa đạt yêu cầu hoặc xác nhận không khớp.')
        await post('complete', { email: email.trim().toLowerCase(), reset_token: token, new_password: next, confirm_password: confirm })
        setToken('')
        setStage('done')
        setNotice(en ? 'Password reset complete. All previous sessions have been signed out.' : 'Đặt lại mật khẩu thành công. Mọi phiên cũ đã hết hiệu lực.')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : (en ? 'An error occurred.' : 'Có lỗi xảy ra.')

      if (stage === 'otp') setFieldErrors({ otp: message })
      else if (stage === 'password') setFieldErrors({ next: message })
      else setError(message)
    } finally {
      setBusy(false)
    }
  }

  const content = (
    <>
      <div className='mx-auto flex size-[72px] items-center justify-center rounded-full bg-linear-to-b from-muted/80 to-background p-2 ring-1 ring-border/70'>
        <div className='flex size-12 items-center justify-center rounded-full bg-card shadow-2xs ring-1 ring-border/60'>
          {stage === 'done' ? <ShieldCheck className='size-5 text-foreground/80' aria-hidden='true' /> : <Mail className='size-5 text-foreground/80' aria-hidden='true' />}
        </div>
      </div>
      <div className='mt-5 text-center'>
        <h1 className='text-[28px] font-semibold tracking-tight text-foreground'>{en ? 'Forgot password' : 'Quên mật khẩu'}</h1>
        <p className='mt-1.5 text-base text-muted-foreground'>{en ? 'Verify by email to set a new password. Never share your code.' : 'Xác thực bằng email để đặt mật khẩu mới. Không chia sẻ mã OTP.'}</p>
      </div>
      <div className='my-6 flex items-center gap-3 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase'>
        <span className='h-px flex-1 bg-border/80' aria-hidden='true' />
        <span>{en ? 'Emergency Department' : 'Khoa Cấp cứu'}</span>
        <span className='h-px flex-1 bg-border/80' aria-hidden='true' />
      </div>
      <div className='space-y-4'>
        {notice && <p role='status' className='rounded-xl bg-muted/60 p-3 text-sm text-foreground'>{notice}</p>}
        {stage !== 'done' && <form onSubmit={submit} noValidate className='space-y-4'>
          {stage === 'email' && <div className='space-y-1.5'><Label htmlFor='email'>{en ? 'Account email' : 'Email tài khoản'}</Label><div className='relative'><Mail className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' /><Input id='email' type='email' autoComplete='email' required value={email} className='h-11 rounded-xl pl-10' aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : undefined} onChange={e => { setEmail(e.target.value); setFieldErrors(values => ({ ...values, email: '' })) }} /></div>{fieldErrors.email && <p id='email-error' className='text-destructive text-xs'>{fieldErrors.email}</p>}</div>}
          {stage === 'otp' && <div className='space-y-1.5'><Label htmlFor='otp'>{en ? '6-digit OTP code' : 'Mã OTP 6 chữ số'}</Label><Input id='otp' inputMode='numeric' pattern='[0-9]{6}' maxLength={6} autoComplete='one-time-code' required value={otp} className='h-11 rounded-xl' aria-invalid={Boolean(fieldErrors.otp)} aria-describedby={fieldErrors.otp ? 'otp-error' : undefined} onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setFieldErrors(values => ({ ...values, otp: '' })) }} />{fieldErrors.otp && <p id='otp-error' className='text-destructive text-xs'>{fieldErrors.otp}</p>}</div>}
          {stage === 'password' && <>
            <div className='space-y-1.5'><Label htmlFor='next'>{en ? 'New password' : 'Mật khẩu mới'}</Label><div className='relative'><Lock className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' /><Input id='next' type='password' autoComplete='new-password' required value={next} className='h-11 rounded-xl pl-10' aria-invalid={Boolean(fieldErrors.next)} aria-describedby={fieldErrors.next ? 'next-error' : undefined} onChange={e => { setNext(e.target.value); setFieldErrors(values => ({ ...values, next: '' })) }} /></div><p className='text-muted-foreground text-xs'>{passwordHint}</p>{fieldErrors.next && <p id='next-error' className='text-destructive text-xs'>{fieldErrors.next}</p>}</div>
            <div className='space-y-1.5'><Label htmlFor='confirm'>{en ? 'Confirm new password' : 'Xác nhận mật khẩu mới'}</Label><div className='relative'><Lock className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' /><Input id='confirm' type='password' autoComplete='new-password' required value={confirm} className='h-11 rounded-xl pl-10' aria-invalid={Boolean(fieldErrors.confirm)} aria-describedby={fieldErrors.confirm ? 'confirm-error' : undefined} onChange={e => { setConfirm(e.target.value); setFieldErrors(values => ({ ...values, confirm: '' })) }} /></div>{fieldErrors.confirm && <p id='confirm-error' className='text-destructive text-xs'>{fieldErrors.confirm}</p>}</div>
          </>}
          {error && <p role='alert' className='text-destructive text-sm'>{error}</p>}
          <Button type='submit' disabled={busy} className='mt-2 h-11 w-full rounded-xl bg-linear-to-b from-[#3B3F7B] to-[#262959] font-medium text-white shadow-sm transition-all hover:from-[#34386E] hover:to-[#1F224B] dark:from-[#4C5199] dark:to-[#323670]'>{busy ? (en ? 'Processing…' : 'Đang xử lý…') : stage === 'email' ? (en ? 'Send verification code' : 'Gửi mã xác thực') : stage === 'otp' ? (en ? 'Verify code' : 'Xác thực mã') : (en ? 'Set new password' : 'Đặt mật khẩu mới')}</Button>
        </form>}
        {stage === 'otp' && <Button type='button' variant='ghost' disabled={busy || cooldown > 0} onClick={() => void requestCode()}>{cooldown > 0 ? (en ? `Resend code (${cooldown}s)` : `Gửi lại mã (${cooldown}s)`) : (en ? 'Resend code' : 'Gửi lại mã')}</Button>}
        {stage === 'password' && <Button type='button' variant='ghost' onClick={() => { setStage('email'); setToken('') }}>{en ? 'Request another code' : 'Yêu cầu mã khác'}</Button>}
        {onBack ? <button type='button' onClick={onBack} className='text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary'>{en ? 'Back to sign in' : 'Về đăng nhập'}</button> : <Link href='/dang-nhap' className='inline-block text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary'>{en ? 'Back to sign in' : 'Về đăng nhập'}</Link>}
      </div>
    </>
  )

  if (embedded) return <div className='relative -top-4 mx-auto my-auto w-full max-w-[480px] py-8 lg:-top-6'>{content}</div>

  return (
    <main className='flex min-h-screen items-center justify-center bg-background p-6'>
      <div className='w-full max-w-[480px]'>{content}</div>
    </main>
  )
}
