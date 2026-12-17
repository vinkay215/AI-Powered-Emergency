'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { useRouter } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { strongPassword, getPasswordHint } from './password-rules'
import { useLocale } from '@/lib/i18n'

export default function ChangePassword() {
  const locale = useLocale()
  const en = locale === 'en'
  const passwordHint = getPasswordHint(locale)
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const validation: Record<string, string> = {}

    if (!current) validation.current = en ? 'Enter temporary password.' : 'Nhập mật khẩu tạm thời.'
    if (!strongPassword(next)) validation.next = passwordHint
    else if (next === current) validation.next = en ? 'New password must differ from temporary password.' : 'Mật khẩu mới phải khác mật khẩu tạm thời.'
    if (next !== confirm) validation.confirm = en ? 'Password confirmation does not match.' : 'Xác nhận mật khẩu không khớp.'
    setFieldErrors(validation)

    if (Object.keys(validation).length) {
      document.getElementById(Object.keys(validation)[0])?.focus()

      return
    }

    setBusy(true)
    setError('')

    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_password: current, new_password: next, confirm_password: confirm })
      })

      const result = await response.json()

      if (!response.ok) {
        if (result.detail === 'CURRENT_PASSWORD_INVALID') {
          setFieldErrors({ current: en ? 'Temporary password is incorrect.' : 'Mật khẩu tạm thời không đúng.' })

          return
        }

        throw new Error(en ? 'Unable to change password. Please try again.' : 'Không thể đổi mật khẩu. Vui lòng thử lại.')
      }

      toast.success(en ? 'Password changed. Please sign in again.' : 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại.')
      router.replace('/dang-nhap')
      router.refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : (en ? 'Unable to change password.' : 'Không thể đổi mật khẩu.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='flex min-h-screen items-center justify-center p-4'>
      <Card className='w-full max-w-md'>
        <CardHeader>
          <ShieldCheck className='text-primary mb-2 size-8' />
          <CardTitle className='text-2xl'>{en ? 'Change Password' : 'Đổi mật khẩu'}</CardTitle>
          <CardDescription>{en ? 'To protect your account, please change your temporary password before opening the workspace.' : 'Để bảo vệ tài khoản, hãy đổi mật khẩu tạm thời trước khi dùng workspace.'}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} noValidate className='space-y-5'>
            <div className='space-y-2'>
              <Label htmlFor='current'>{en ? 'Temporary Password' : 'Mật khẩu tạm thời'}</Label>
              <Input id='current' type='password' autoComplete='current-password' required value={current} aria-invalid={Boolean(fieldErrors.current)} aria-describedby={fieldErrors.current ? 'current-error' : undefined} onChange={e => { setCurrent(e.target.value); setFieldErrors(values => ({ ...values, current: '' })) }} />
              {fieldErrors.current && <p id='current-error' className='text-destructive text-xs'>{fieldErrors.current}</p>}
            </div>
            <div className='space-y-2'>
              <Label htmlFor='next'>{en ? 'New Password' : 'Mật khẩu mới'}</Label>
              <Input id='next' type='password' autoComplete='new-password' required value={next} aria-invalid={Boolean(fieldErrors.next)} aria-describedby={fieldErrors.next ? 'next-error' : undefined} onChange={e => { setNext(e.target.value); setFieldErrors(values => ({ ...values, next: '' })) }} />
              <p className='text-muted-foreground text-xs'>{passwordHint}</p>
              {fieldErrors.next && <p id='next-error' className='text-destructive text-xs'>{fieldErrors.next}</p>}
            </div>
            <div className='space-y-2'>
              <Label htmlFor='confirm'>{en ? 'Confirm New Password' : 'Xác nhận mật khẩu mới'}</Label>
              <Input id='confirm' type='password' autoComplete='new-password' required value={confirm} aria-invalid={Boolean(fieldErrors.confirm)} aria-describedby={fieldErrors.confirm ? 'confirm-error' : undefined} onChange={e => { setConfirm(e.target.value); setFieldErrors(values => ({ ...values, confirm: '' })) }} />
              {fieldErrors.confirm && <p id='confirm-error' className='text-destructive text-xs'>{fieldErrors.confirm}</p>}
            </div>
            {error && <p role='alert' className='text-destructive text-sm'>{error}</p>}
            <Button type='submit' disabled={busy} className='w-full'>{busy ? (en ? 'Updating…' : 'Đang đổi…') : (en ? 'Change Password' : 'Đổi mật khẩu')}</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
