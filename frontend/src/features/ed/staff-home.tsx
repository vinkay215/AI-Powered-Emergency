'use client'

import { useState } from 'react'

import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export function StaffHome({ name, email }: { name: string; email: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function logout() {
    setBusy(true)

    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })

      if (!response.ok) throw new Error()
      router.replace('/dang-nhap')
      router.refresh()
    } catch {
      setError('Không thể đăng xuất. Vui lòng thử lại.')
      setBusy(false)
    }
  }

  return (
    <main className='flex min-h-screen items-center justify-center p-6'>
      <Card className='w-full max-w-lg'>
        <CardHeader>
          <CardTitle>Xin chào, {name}</CardTitle>
          <CardDescription>{email}</CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <p className='text-muted-foreground text-sm'>
            Tài khoản nhân viên đã được kích hoạt. Liên hệ quản trị viên để được cấp quyền phù hợp với nhiệm vụ.
          </p>
          {error && <p role='alert'>{error}</p>}
          <Button disabled={busy} onClick={() => void logout()}>
            {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </Button>
        </CardContent>
      </Card>
    </main>
  )
}
