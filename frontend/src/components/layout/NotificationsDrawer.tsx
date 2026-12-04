'use client'

import { useCallback, useEffect, useState } from 'react'

import Link from 'next/link'
import { Bell, Check, RefreshCw } from 'lucide-react'

import { NotificationIcon } from '@/components/layout/HeaderIcons'
import { Button } from '@/components/ui/button'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { dateTime } from '@/features/ed/types'
import { EsiBadge } from '@/features/ed/ui'
import type { Notice } from '@/features/ed/types'

function formatNoticeTime(value: string) {
  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? 'Chưa có thời gian' : new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(date)
}

export function NotificationsDrawer({ role }: { role: string }) {
  const [open, setOpen] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [revision, setRevision] = useState(0)

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
  }, [])

  useEffect(() => {
    if (!open) return

    let active = true

    api<Notice[]>('/api/v1/notifications').then(data => {
      if (active) {
        setNotices(data)
        setLoaded(true)
      }
    }).catch(error => {
      if (active) setError(error instanceof Error ? error.message : 'Không thể tải thông báo.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    const refresh = reload

    window.addEventListener('app:refresh', refresh)

    return () => {
      active = false
      window.removeEventListener('app:refresh', refresh)
    }
  }, [open, revision, reload])

  const markRead = useCallback(async (notice: Notice) => {
    setPending(notice.id)
    setError('')

    try {
      await api(`/api/v1/notifications/${notice.id}/read`, { method: 'PATCH' })
      setNotices(current => current.map(item => item.id === notice.id ? { ...item, is_read: true, status: 'read' } : item))
      window.dispatchEvent(new Event('app:refresh'))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể đánh dấu đã đọc.')
    } finally {
      setPending(null)
    }
  }, [])

  const unread = notices.filter(notice => !notice.is_read && notice.status !== 'resolved').length
  const visible = unreadOnly ? notices.filter(notice => !notice.is_read && notice.status !== 'resolved') : notices

  return (
    <Sheet open={open} onOpenChange={nextOpen => {
      if (nextOpen) {
        setLoading(true)
        setError('')
      }

      setOpen(nextOpen)
    }}>
      <Tooltip>
        <TooltipTrigger render={<span className='inline-flex' />}>
          <SheetTrigger render={<Button variant='ghost' size='icon' aria-label='Thông báo' className='relative size-10 rounded-full bg-card text-foreground transition-colors hover:bg-muted' />}>
            <NotificationIcon className='size-5' />
            {(unread > 0 || !loaded) && <span className='absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-500 ring-2 ring-card' />}
          </SheetTrigger>
        </TooltipTrigger>
        <TooltipContent side='bottom' sideOffset={10}>Thông báo</TooltipContent>
      </Tooltip>
      <SheetContent side='right' className='notifications-drawer gap-0 overflow-hidden border border-border/50 shadow-2xl'>
        <SheetHeader className='sr-only'>
          <SheetTitle className='text-xl font-semibold'>Thông báo</SheetTitle>
          <SheetDescription>{loading ? 'Đang cập nhật thông báo…' : `${unread} thông báo chưa đọc`}</SheetDescription>
        </SheetHeader>
        <div className='flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-3 pr-14'>
          <Button size='sm' variant={unreadOnly ? 'ghost' : 'secondary'} className='rounded-full' aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Tất cả</Button>
          <Button size='sm' variant={unreadOnly ? 'secondary' : 'ghost'} className='rounded-full' aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Chưa đọc</Button>
          <Button size='icon-sm' variant='ghost' className='ml-auto rounded-full' aria-label='Làm mới thông báo' disabled={loading} onClick={reload}><RefreshCw className={cn('size-4', loading && 'animate-spin')} /></Button>
        </div>
        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3'>
          {error && <p role='alert' className='mx-2 mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive'>{error}</p>}
          {loading && notices.length === 0 ? <p role='status' className='p-6 text-center text-sm text-muted-foreground'>Đang tải thông báo…</p> : (
            <ul className='space-y-2'>
              {visible.map(notice => (
                <li key={notice.id} className={cn('rounded-2xl border p-3', notice.is_read || notice.status === 'resolved' ? 'border-border/50 bg-background' : 'border-primary/15 bg-primary/5')}>
                  <div className='flex items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <p className='text-sm font-semibold leading-snug break-words'>{notice.patient_name || 'Thông báo khoa cấp cứu'}</p>
                      {notice.patient_code && <p className='mt-0.5 text-[11px] text-muted-foreground'>{notice.patient_code}</p>}
                    </div>
                    {!notice.is_read && notice.status !== 'resolved' && <span className='mt-1.5 size-2 shrink-0 rounded-full bg-primary' aria-label='Chưa đọc' />}
                  </div>
                  <div className='mt-2 flex items-start gap-2'>
                    {notice.esi && <span className='shrink-0'><EsiBadge value={notice.esi} /></span>}
                    <p className='text-xs font-medium leading-relaxed break-words'>{notice.title.replace(/^ED-[A-Za-z0-9-]+:\s*/i, '').replace(notice.esi ? /^ESI\s*[1-5]\s*[:·–-]\s*/i : /$^/, '')}</p>
                  </div>
                  {notice.reason && <p className='mt-1.5 text-xs leading-relaxed text-muted-foreground'>Ghi chú: {notice.reason}</p>}
                  <time dateTime={notice.created_at} title={dateTime(notice.created_at)} className='mt-2 block text-[11px] text-muted-foreground'>{formatNoticeTime(notice.created_at)}</time>
                  <div className='mt-2.5 flex flex-wrap items-center gap-2'>
                    {notice.visit_code && <Button size='sm' variant='outline' className='h-8 rounded-full text-xs' nativeButton={false} render={<Link href={`/${role}/luot-cap-cuu/${encodeURIComponent(notice.visit_code)}`} onClick={() => setOpen(false)} />}>Xem bệnh nhân</Button>}
                    {!notice.is_read && notice.status !== 'resolved' ? <Button size='sm' variant='ghost' className='h-8 rounded-full text-xs' disabled={pending !== null} onClick={() => void markRead(notice)}><Check className='size-3.5' />{pending === notice.id ? 'Đang lưu…' : 'Đánh dấu đã đọc'}</Button> : <span className='text-xs text-muted-foreground'>{notice.status === 'resolved' ? 'Đã xử lý' : 'Đã đọc'}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!loading && !error && visible.length === 0 && <div className='flex flex-col items-center gap-3 px-4 py-14 text-center text-muted-foreground'><Bell className='size-8 opacity-50' /><p className='text-sm'>{unreadOnly ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo.'}</p></div>}
        </div>
        <div className='shrink-0 border-t border-border/60 p-4'>
          <Button variant='outline' className='w-full rounded-full' nativeButton={false} render={<Link href={`/${role}/canh-bao`} onClick={() => setOpen(false)} />}>Xem tất cả cảnh báo</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
