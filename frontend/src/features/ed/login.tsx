'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Activity, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthBackgroundShape from '@/assets/svg/auth-background-shape'

const lockedMessage = 'Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.'

export default function Login({ accountLocked = false }: { accountLocked?: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(accountLocked ? lockedMessage : '')
  const [success, setSuccess] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    const fields = new FormData(event.currentTarget)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') })
      })

      const result = await response.json()

      if (!response.ok) {
        const message =
          result.detail === 'INVALID_CREDENTIALS'
            ? 'Email hoặc mật khẩu không đúng.'
            : result.detail === 'ACCOUNT_LOCKED'
              ? lockedMessage
            : result.detail === 'LOGIN_RATE_LIMIT'
              ? 'Đã vượt giới hạn đăng nhập. Vui lòng chờ một phút rồi thử lại.'
              : 'Backend chưa sẵn sàng. Vui lòng thử lại.'

        toast.error('Đăng nhập thất bại', { description: message })
        throw new Error(message)
      }

      const firstLogin = Boolean(result.user.must_change_password)
      const successMessage = firstLogin ? 'Vui lòng đổi mật khẩu tạm thời trước khi sử dụng.' : 'Chào mừng bạn quay lại TriageFlow.'

      setSuccess('Đăng nhập thành công. Đang mở workspace…')
      toast.success('Đăng nhập thành công', { description: successMessage })
      await new Promise(resolve => window.setTimeout(resolve, 500))
      router.push(firstLogin ? '/doi-mat-khau' : `/${result.user.role}`)
      router.refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể đăng nhập')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4'>
      <div className='pointer-events-none absolute inset-0 opacity-40'>
        <AuthBackgroundShape />
      </div>
      <div className='relative grid w-full max-w-5xl gap-12 lg:grid-cols-2'>
        <section className='hidden self-center lg:block'>
          <Activity className='text-primary mb-6 size-12' />
          <h1 className='text-5xl font-semibold tracking-tight'>TriageFlow ED</h1>
          <p className='text-muted-foreground mt-5 text-xl'>
            Một luồng chăm sóc rõ ràng từ tiếp nhận đến rời Khoa Cấp cứu.
          </p>
          <p className='mt-8 flex items-center gap-2 text-sm'>
            <ShieldCheck className='size-5' /> Workspace theo vai trò · dữ liệu lưu tại backend
          </p>
        </section>
        <Card className='w-full'>
          <CardHeader>
            <CardTitle className='text-2xl'>Đăng nhập</CardTitle>
            <CardDescription>Sử dụng tài khoản cá nhân do đơn vị cấp. Không dùng chung tài khoản.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className='space-y-5'>
              <div className='space-y-2'>
                <Label htmlFor='username'>Email</Label>
                <Input id='username' name='username' type='email' required autoComplete='username' className='h-11' />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='password'>Mật khẩu</Label>
                <Input
                  id='password'
                  name='password'
                  type='password'
                  required
                  autoComplete='current-password'
                  className='h-11'
                />
              </div>
              {error && (
                <Alert variant='destructive'>
                  <AlertCircle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {success && (
                <Alert className='border-emerald-600/40 text-emerald-700 dark:border-emerald-400/40 dark:text-emerald-300'>
                  <CheckCircle2 />
                  <AlertDescription className='text-current'>{success}</AlertDescription>
                </Alert>
              )}
              <Button type='submit' disabled={busy} className='h-11 w-full'>
                {busy ? 'Đang xác thực…' : 'Vào workspace'}
              </Button>
            </form>
            <Link href='/quen-mat-khau' className='text-primary mt-4 inline-block text-sm'>
              Quên mật khẩu?
            </Link>
            <Link href='/' className='text-primary mt-4 inline-block text-sm'>
              Về trang giới thiệu
            </Link>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
