'use client'

import { useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { ServerOff, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export function BackendUnavailable() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function retry() {
    setBusy(true)
    setMessage('')

    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store', signal: AbortSignal.timeout(12000) })

      if (response.status === 401) {
        router.replace('/dang-nhap')

        return
      }

      if (!response.ok) {
        setMessage('Backend vẫn chưa sẵn sàng. Liên hệ bộ phận vận hành để kiểm tra dịch vụ.')

        return
      }

      const user = await response.json()

      if (!['nurse', 'doctor', 'manager', 'admin', 'staff'].includes(user.role)) {
        setMessage('Chưa xác minh được quyền truy cập. Liên hệ quản trị hệ thống.')

        return
      }

      router.replace(`/${user.role}`)
      router.refresh()
    } catch {
      setMessage('Chưa thể kết nối đến hệ thống. Vui lòng kiểm tra kết nối hoặc thử lại sau.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className='flex min-h-screen items-center justify-center p-6'>
      <Card className='w-full max-w-lg'>
        <CardHeader>
          <ServerOff className='text-muted-foreground mb-3 size-8' />
          <CardTitle className='text-2xl'>Chưa kết nối được backend</CardTitle>
          <CardDescription>
            Chưa thể xác minh phiên đăng nhập nên workspace tạm thời không được mở. Phiên không bị xóa chỉ vì mất kết
            nối.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <p className='text-muted-foreground text-sm'>
            Dịch vụ backend có thể chưa chạy, đang khởi động hoặc mất kết nối. Liên hệ bộ phận vận hành; không nhập lại
            hồ sơ cho đến khi hệ thống sẵn sàng.
          </p>
          {message && (
            <p role='status' className='text-sm'>
              {message}
            </p>
          )}
          <div className='flex flex-wrap gap-3'>
            <Button disabled={busy} onClick={() => void retry()}>
              <RefreshCw className={busy ? 'animate-spin' : ''} />
              {busy ? 'Đang kiểm tra…' : 'Thử kết nối lại'}
            </Button>
            <Button variant='outline' nativeButton={false} render={<Link href='/dang-nhap' />}>
              Về đăng nhập
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
