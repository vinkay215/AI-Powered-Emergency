'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import {
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  ShieldCheck,
  UserRound
} from 'lucide-react'

import LanguageDropdown from '@/components/shared/LanguageDropdown'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useLocale } from '@/lib/i18n'
import ForgotPassword from './forgot-password'

export default function Login({ accountLocked = false }: { accountLocked?: boolean }) {
  const en = useLocale() === 'en'

  const lockedMessage = en
    ? 'Your account has been locked by an administrator. Please contact support.'
    : 'Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.'

  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [resetMode, setResetMode] = useState(false)

  useEffect(() => {
    if (!accountLocked) return

    toast.error(en ? 'Sign in failed' : 'Đăng nhập thất bại', {
      id: 'account-locked',
      description: lockedMessage
    })
  }, [accountLocked, en, lockedMessage])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError('')
    setBusy(true)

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
            ? (en ? 'Invalid email or password.' : 'Email hoặc mật khẩu không đúng.')
            : result.detail === 'ACCOUNT_LOCKED'
              ? lockedMessage
              : result.detail === 'LOGIN_RATE_LIMIT'
                ? (en ? 'Too many login attempts. Please wait a minute and try again.' : 'Đã vượt giới hạn đăng nhập. Vui lòng chờ một phút rồi thử lại.')
                : result.detail === 'INVALID_ORIGIN'
                  ? (en ? 'This site address is not allowed for sign-in. Use the configured local URL.' : 'Địa chỉ trang web chưa được cho phép đăng nhập. Hãy dùng URL local đã cấu hình.')
                  : (en ? 'Backend service unavailable. Please try again.' : 'Backend chưa sẵn sàng. Vui lòng thử lại.')

        setSubmitError(message)
        toast.error(en ? 'Sign in failed' : 'Đăng nhập thất bại', { description: message })

        return
      }

      const firstLogin = Boolean(result.user.must_change_password)

      const successMessage = firstLogin
        ? (en ? 'Please change your temporary password before continuing.' : 'Vui lòng đổi mật khẩu tạm thời trước khi sử dụng.')
        : (en ? 'Welcome back to TriageFlow.' : 'Chào mừng bạn quay lại TriageFlow.')

      toast.success(en ? 'Signed in successfully' : 'Đăng nhập thành công', { description: successMessage })
      await new Promise(resolve => window.setTimeout(resolve, 500))
      router.push(firstLogin ? '/doi-mat-khau' : `/${result.user.role}`)
      router.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : (en ? 'Unable to sign in' : 'Không thể đăng nhập')

      setSubmitError(message)
      toast.error(en ? 'Sign in failed' : 'Đăng nhập thất bại', { description: message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='grid min-h-[calc(100dvh/var(--desktop-ui-scale,1))] w-full bg-background lg:grid-cols-[auto_1fr]'>
      <section className='flex min-h-[calc(100dvh/var(--desktop-ui-scale,1))] flex-col justify-between px-6 py-6 sm:px-10 lg:order-2 lg:px-14 lg:py-8'>
        <header className='flex items-center justify-between gap-4'>
          <span aria-hidden='true' />
          <div className='flex items-center gap-2 text-xs sm:text-sm'>
            <span className='hidden text-muted-foreground sm:inline'>
              {en ? 'Need overview?' : 'Tìm hiểu hệ thống?'}
            </span>
            <Link
              href='/'
              className='inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-muted'
            >
              {en ? 'Overview' : 'Trang giới thiệu'}
            </Link>
          </div>
        </header>

        {resetMode ? <ForgotPassword embedded onBack={() => setResetMode(false)} /> : <div className='relative -top-4 mx-auto my-auto w-full max-w-[480px] py-8 lg:-top-6'>
          <div className='mx-auto flex size-[72px] items-center justify-center rounded-full bg-linear-to-b from-muted/80 to-background p-2 ring-1 ring-border/70'>
            <div className='flex size-12 items-center justify-center rounded-full bg-card shadow-2xs ring-1 ring-border/60'>
              <UserRound className='size-5 text-foreground/80' aria-hidden='true' />
            </div>
          </div>

          <div className='mt-5 text-center'>
            <h1 className='text-[28px] font-semibold tracking-tight text-foreground'>
              {en ? 'Sign in to your account' : 'Đăng nhập tài khoản'}
            </h1>
            <p className='mt-1.5 text-base text-muted-foreground'>
              {en ? 'Enter your assigned staff details to sign in.' : 'Nhập thông tin tài khoản nhân sự để đăng nhập.'}
            </p>
          </div>

          <div className='my-6 flex items-center gap-3 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase'>
            <span className='h-px flex-1 bg-border/80' aria-hidden='true' />
            <span>{en ? 'Emergency Department' : 'Khoa Cấp cứu'}</span>
            <span className='h-px flex-1 bg-border/80' aria-hidden='true' />
          </div>

          <form onSubmit={submit} className='space-y-4'>
            {(accountLocked || submitError) && (
              <p role='alert' className='rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive'>
                {accountLocked ? lockedMessage : submitError}
              </p>
            )}
            <div className='space-y-1.5'>
              <Label htmlFor='username'>Email</Label>
              <div className='relative'>
                <Mail className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
                <Input
                  id='username'
                  name='username'
                  type='email'
                  placeholder='name@triageflow.local'
                  required
                  autoComplete='username'
                  className='h-12 rounded-xl pl-10'
                />
              </div>
            </div>

            <div className='space-y-1.5'>
              <Label htmlFor='password'>{en ? 'Password' : 'Mật khẩu'}</Label>
              <div className='relative'>
                <Lock className='pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
                <Input
                  id='password'
                  name='password'
                  type={showPassword ? 'text' : 'password'}
                  placeholder='••••••••••••'
                  required
                  autoComplete='current-password'
                  className='h-12 rounded-xl pr-10 pl-10'
                />
                <button
                  type='button'
                  aria-label={showPassword ? (en ? 'Hide password' : 'Ẩn mật khẩu') : (en ? 'Show password' : 'Hiện mật khẩu')}
                  onClick={() => setShowPassword(value => !value)}
                  className='absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2'
                >
                  {showPassword ? <EyeOff className='size-4' /> : <Eye className='size-4' />}
                </button>
              </div>
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs sm:text-sm'>
              <span className='inline-flex items-center gap-1.5 text-muted-foreground'>
                <ShieldCheck className='size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400' aria-hidden='true' />
                {en ? 'Role-based staff access' : 'Tài khoản cấp nội bộ'}
              </span>
              <button type='button' onClick={() => setResetMode(true)} className='font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary'>
                {en ? 'Forgot password?' : 'Quên mật khẩu?'}
              </button>
            </div>

            <Button
              type='submit'
              disabled={busy}
              className='mt-2 h-12 w-full rounded-xl bg-linear-to-b from-[#3B3F7B] to-[#262959] font-medium text-white shadow-sm transition-all hover:from-[#34386E] hover:to-[#1F224B] dark:from-[#4C5199] dark:to-[#323670]'
            >
              {busy ? (en ? 'Authenticating…' : 'Đang xác thực…') : (en ? 'Sign in' : 'Đăng nhập')}
            </Button>
          </form>
        </div>}

        <footer className='flex items-center justify-between gap-4 text-xs text-muted-foreground'>
          <span>© 2026 TriageFlow ED</span>
          <LanguageDropdown
            align='end'
            trigger={
              <Button
                type='button'
                variant='ghost'
                size='sm'
                className='h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground'
                aria-label={en ? 'Language' : 'Ngôn ngữ'}
              >
                <Globe className='size-3.5' />
                <span>{en ? 'ENG' : 'VIE'}</span>
                <ChevronDown className='size-3.5 opacity-70' />
              </Button>
            }
          />
        </footer>
      </section>

      <aside className='hidden h-[calc(100dvh/var(--desktop-ui-scale,1))] bg-background p-4 lg:order-1 lg:flex lg:items-center'>
        <img
          src='/images/brands/loginbanner.avif'
          alt={en ? 'TriageFlow ESI Triage Showcase' : 'Minh họa hệ thống phân loại cấp cứu TriageFlow'}
          className='block h-auto max-h-full w-auto max-w-[calc(44vw/var(--desktop-ui-scale,1))] rounded-[24px] dark:ring-1 dark:ring-white/10'
        />
      </aside>
    </main>
  )
}
