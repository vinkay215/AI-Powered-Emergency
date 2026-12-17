'use client'
import { useState } from 'react'

import { useRouter } from 'next/navigation'
import { EyeIcon, EyeOffIcon, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Alert, AlertDescription } from '@/components/ui/alert'

const roleHome: Record<string, string> = { nurse: '/nurse', doctor: '/doctor', manager: '/manager', admin: '/admin' }

export default function LoginForm() {
  const router = useRouter(); const [username, setUsername] = useState('nurse@triageflow.local'); const [password, setPassword] = useState('nurse123'); const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')

    try { const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }); const body = await response.json();

 if (!response.ok) throw new Error(body.detail ?? 'Đăng nhập thất bại'); router.replace(roleHome[body.user.role] ?? '/nurse') } catch (caught) { setError(caught instanceof Error ? caught.message : 'Đăng nhập thất bại') } finally { setBusy(false) }
  }

  return <form onSubmit={submit}><FieldGroup className='gap-4'>{error && <Alert variant='destructive'><AlertDescription>{error}</AlertDescription></Alert>}<Field className='gap-2'><FieldLabel htmlFor='userEmail'>Email tài khoản</FieldLabel><Input id='userEmail' value={username} onChange={event => setUsername(event.target.value)} autoComplete='username' /></Field><Field className='gap-2'><FieldLabel htmlFor='password'>Mật khẩu</FieldLabel><InputGroup><InputGroupInput id='password' value={password} onChange={event => setPassword(event.target.value)} type={visible ? 'text' : 'password'} autoComplete='current-password' /><InputGroupAddon align='inline-end' className='pr-1.5'><Button type='button' variant='ghost' size='icon' onClick={() => setVisible(value => !value)}>{visible ? <EyeOffIcon /> : <EyeIcon />}<span className='sr-only'>Hiện/ẩn mật khẩu</span></Button></InputGroupAddon></InputGroup></Field><Field><Button className='h-11 w-full' type='submit' disabled={busy}>{busy && <Loader2 className='animate-spin' />} {busy ? 'Đang xác thực…' : 'Đăng nhập vào TriageFlow'}</Button></Field></FieldGroup></form>
}
