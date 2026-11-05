'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'
import { Mail, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { strongPassword, passwordHint } from './password-rules'

type Stage = 'email' | 'otp' | 'password' | 'done'

export default function ForgotPassword() {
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

    if (!response.ok) throw new Error(response.status === 503 ? 'Dịch vụ chưa sẵn sàng. Vui lòng thử lại sau.' : action === 'verify' ? 'Mã không đúng, đã hết hạn hoặc quá số lần thử.' : action === 'complete' ? 'Phiên đặt lại đã hết hạn. Hãy yêu cầu mã mới.' : 'Không thể gửi yêu cầu. Vui lòng thử lại.')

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
      setNotice('Nếu email có tài khoản, mã 6 chữ số sẽ được gửi đến hộp thư. Mã có hiệu lực 5 phút.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể gửi yêu cầu.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    const validation: Record<string, string> = {}

    if (stage === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) validation.email = 'Nhập email hợp lệ.'
    if (stage === 'otp' && !/^[0-9]{6}$/.test(otp)) validation.otp = 'Nhập đủ 6 chữ số.'

    if (stage === 'password') {
      if (!strongPassword(next)) validation.next = passwordHint
      if (next !== confirm) validation.confirm = 'Xác nhận mật khẩu không khớp.'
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
        setNotice('Mã hợp lệ. Hãy đặt mật khẩu mới.')
      } else if (stage === 'password') {
        if (!strongPassword(next) || next !== confirm) throw new Error('Mật khẩu chưa đạt yêu cầu hoặc xác nhận không khớp.')
        await post('complete', { email: email.trim().toLowerCase(), reset_token: token, new_password: next, confirm_password: confirm })
        setToken('')
        setStage('done')
        setNotice('Đặt lại mật khẩu thành công. Mọi phiên cũ đã hết hiệu lực.')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Có lỗi xảy ra.'

      if (stage === 'otp') setFieldErrors({ otp: message })
      else if (stage === 'password') setFieldErrors({ next: message })
      else setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='flex min-h-screen items-center justify-center p-4'>
      <Card className='w-full max-w-md'>
        <CardHeader>
          {stage === 'done' ? <ShieldCheck className='text-primary mb-2 size-8' /> : <Mail className='text-primary mb-2 size-8' />}
          <CardTitle className='text-2xl'>Quên mật khẩu</CardTitle>
          <CardDescription>Xác thực bằng email để đặt mật khẩu mới. Không chia sẻ mã OTP với người khác.</CardDescription>
        </CardHeader>
        <CardContent className='space-y-5'>
          {notice && <p role='status' className='text-primary text-sm'>{notice}</p>}
          {stage !== 'done' && <form onSubmit={submit} noValidate className='space-y-5'>
            {stage === 'email' && <div className='space-y-2'><Label htmlFor='email'>Email tài khoản</Label><Input id='email' type='email' autoComplete='email' required value={email} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : undefined} onChange={e => { setEmail(e.target.value); setFieldErrors(values => ({ ...values, email: '' })) }} />{fieldErrors.email && <p id='email-error' className='text-destructive text-xs'>{fieldErrors.email}</p>}</div>}
            {stage === 'otp' && <div className='space-y-2'><Label htmlFor='otp'>Mã OTP 6 chữ số</Label><Input id='otp' inputMode='numeric' pattern='[0-9]{6}' maxLength={6} autoComplete='one-time-code' required value={otp} aria-invalid={Boolean(fieldErrors.otp)} aria-describedby={fieldErrors.otp ? 'otp-error' : undefined} onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setFieldErrors(values => ({ ...values, otp: '' })) }} />{fieldErrors.otp && <p id='otp-error' className='text-destructive text-xs'>{fieldErrors.otp}</p>}</div>}
            {stage === 'password' && <>
              <div className='space-y-2'><Label htmlFor='next'>Mật khẩu mới</Label><Input id='next' type='password' autoComplete='new-password' required value={next} aria-invalid={Boolean(fieldErrors.next)} aria-describedby={fieldErrors.next ? 'next-error' : undefined} onChange={e => { setNext(e.target.value); setFieldErrors(values => ({ ...values, next: '' })) }} /><p className='text-muted-foreground text-xs'>{passwordHint}</p>{fieldErrors.next && <p id='next-error' className='text-destructive text-xs'>{fieldErrors.next}</p>}</div>
              <div className='space-y-2'><Label htmlFor='confirm'>Xác nhận mật khẩu mới</Label><Input id='confirm' type='password' autoComplete='new-password' required value={confirm} aria-invalid={Boolean(fieldErrors.confirm)} aria-describedby={fieldErrors.confirm ? 'confirm-error' : undefined} onChange={e => { setConfirm(e.target.value); setFieldErrors(values => ({ ...values, confirm: '' })) }} />{fieldErrors.confirm && <p id='confirm-error' className='text-destructive text-xs'>{fieldErrors.confirm}</p>}</div>
            </>}
            {error && <p role='alert' className='text-destructive text-sm'>{error}</p>}
            <Button type='submit' disabled={busy} className='w-full'>{busy ? 'Đang xử lý…' : stage === 'email' ? 'Gửi mã xác thực' : stage === 'otp' ? 'Xác thực mã' : 'Đặt mật khẩu mới'}</Button>
          </form>}
          {stage === 'otp' && <Button type='button' variant='ghost' disabled={busy || cooldown > 0} onClick={() => void requestCode()}>{cooldown > 0 ? `Gửi lại mã (${cooldown}s)` : 'Gửi lại mã'}</Button>}
          {stage === 'password' && <Button type='button' variant='ghost' onClick={() => { setStage('email'); setToken('') }}>Yêu cầu mã khác</Button>}
          <Link href='/dang-nhap' className='text-primary inline-block text-sm'>Về đăng nhập</Link>
        </CardContent>
      </Card>
    </main>
  )
}
