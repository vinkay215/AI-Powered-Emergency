'use client'

import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div role='alert' className='space-y-4 p-8'><h1 className='text-2xl font-semibold'>Không tải được workspace</h1><p>Kiểm tra backend đang chạy và database đã migrate, rồi thử lại.</p><Button onClick={reset}>Thử lại</Button></div>
}
