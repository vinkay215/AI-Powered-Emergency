import Link from 'next/link'

import { Activity, ArrowRight, BedDouble, Brain, ClipboardList } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

export default function Home() {
  return (
    <main className='mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-10 px-6 py-16'>
      <div>
        <Activity className='text-primary mb-6 size-12' />
        <p className='text-primary text-xs font-semibold tracking-widest'>TRIAGEFLOW · EMERGENCY DEPARTMENT</p>
        <h1 className='mt-4 max-w-3xl text-5xl font-semibold tracking-tight sm:text-7xl'>
          Điều phối cấp cứu.
          <br />
          Rõ ràng từng bước.
        </h1>
        <p className='text-muted-foreground mt-6 max-w-2xl text-lg'>
          Tiếp nhận, ghi sinh hiệu, hỗ trợ ESI và quản lý hàng đợi/giường trong một workspace theo vai trò.
        </p>
        <Button className='mt-8 h-11 px-6' nativeButton={false} render={<Link href='/dang-nhap' />}>
          Đăng nhập hệ thống <ArrowRight />
        </Button>
      </div>
      <div className='grid gap-4 sm:grid-cols-3'>
        {[
          [ClipboardList, 'Tiếp nhận & triage', 'Hồ sơ bệnh nhân và lịch sử sinh hiệu theo lượt khám.'],
          [Brain, 'AI hỗ trợ minh bạch', 'Gợi ý ESI, xác suất model và giải thích SHAP.'],
          [BedDouble, 'Luồng bệnh nhân ED', 'Hàng đợi đã phân loại, inventory giường của đơn vị và trạng thái rời ED.']
        ].map(([Icon, title, text]) => {
          const Component = Icon as typeof Activity

          return (
            <Card key={String(title)}>
              <CardHeader>
                <Component className='text-primary mb-4 size-6' />
                <CardTitle>{String(title)}</CardTitle>
                <CardDescription>{String(text)}</CardDescription>
              </CardHeader>
            </Card>
          )
        })}
      </div>
    </main>
  )
}
