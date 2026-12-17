'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, BellRing, Check, Clock3, RefreshCw, Siren } from 'lucide-react'
import { toast } from 'sonner'

import { NotificationIcon } from '@/components/layout/HeaderIcons'
import { Button } from '@/components/ui/button'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { installAudioUnlock, playAiReviewSound, playCriticalEsiSound, unlockAlertAudio } from '@/lib/alert-sound'
import { api } from '@/lib/api'
import { isSelfTriggeredTriageNotice, shouldNotifyRoleForAlert } from '@/lib/triage-alert-sync'
import type { RealtimeStatus } from '@/hooks/use-ed-realtime'
import { localizeNotificationReason, localizeNotificationTitle, useLocale, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { dateTime, relativeDateTime } from '@/features/ed/types'
import { EsiBadge } from '@/features/ed/ui'
import type { Notice } from '@/features/ed/types'

function formatNoticeTime(value: string, locale: Locale) {
  return relativeDateTime(value, locale)
}

function formatNoticeMessage(notice: Notice, locale: Locale) {
  return localizeNotificationTitle(notice.title, notice.esi, locale)
}

function readNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'

  return Notification.permission
}

function noticeSourcePriority(eventKey: string): number {
  if (eventKey.startsWith('nurse-review:')) return 3
  if (eventKey.startsWith('ai-review:')) return 2
  if (eventKey.startsWith('critical:')) return 1

  return 0
}

function alertStorageKey(role: string): string {
  return `triageflow:esi1-toasted:${role}`
}

function readAlertedKeys(role: string): Set<string> {
  if (typeof window === 'undefined') return new Set()

  try {
    const raw = window.sessionStorage.getItem(alertStorageKey(role))

    if (!raw) return new Set()
    const parsed = JSON.parse(raw)

    return Array.isArray(parsed) ? new Set(parsed.filter((item): item is string => typeof item === 'string')) : new Set()
  } catch {
    return new Set()
  }
}

function writeAlertedKeys(role: string, keys: Set<string>): void {
  if (typeof window === 'undefined') return

  try {
    window.sessionStorage.setItem(alertStorageKey(role), JSON.stringify(Array.from(keys).slice(-100)))
  } catch {
    // Session storage is optional; in-memory deduplication still prevents duplicates.
  }
}

export function NotificationsDrawer({ role, realtimeStatus }: { role: string; realtimeStatus?: RealtimeStatus }) {
  const locale = useLocale()
  const en = locale === 'en'
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [revision, setRevision] = useState(0)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported')
  const initializedRef = useRef(false)
  const seenVersionsRef = useRef<Map<string, string>>(new Map())
  const alertedEsi1Ref = useRef<Set<string>>(new Set())
  const openRef = useRef(open)

  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    alertedEsi1Ref.current = readAlertedKeys(role)
  }, [role])

  useEffect(() => installAudioUnlock(), [])

  useEffect(() => {
    queueMicrotask(() => setPermission(readNotificationPermission()))
  }, [])

  const notifyCornerAlert = useCallback((notice: Notice) => {
    const isAiReview = notice.event_key.startsWith('ai-review:')
    const isNurseReview = notice.event_key.startsWith('nurse-review:')
    const isEsi1 = notice.esi === 1

    const heading = isEsi1
      ? isAiReview
        ? (en ? 'AI suggested ESI 1 · Critical' : 'AI vừa gợi ý ESI 1 · Nguy kịch')
        : isNurseReview
          ? (en ? 'Doctor evaluated ESI 1 · Critical' : 'Bác sĩ vừa đánh giá ESI 1 · Nguy kịch')
          : (en ? 'Critical ESI 1 Alert' : 'Cảnh báo bệnh nhân ESI 1')
      : isNurseReview
        ? (en ? `Doctor evaluated ESI ${notice.esi ?? ''}` : `Bác sĩ vừa đánh giá ESI ${notice.esi ?? ''}`)
        : notice.esi === 2
          ? (en ? 'AI suggested ESI 2 · Emergent' : 'AI vừa gợi ý ESI 2 · Cấp cứu')
          : (en ? `AI suggested ESI ${notice.esi ?? ''} · Review` : `AI vừa gợi ý ESI ${notice.esi ?? ''} · Chờ bác sĩ`)

    const patientSummary = [notice.patient_name, notice.patient_code || notice.visit_code].filter(Boolean).join(' · ')
    const detailText = formatNoticeMessage(notice, locale)
    const reasonText = localizeNotificationReason(notice.reason, locale)
    const sourceTag = notice.event_key.split(':', 1)[0] || 'alert'
    const toastId = `ed-alert-${notice.visit_id || notice.id}-${sourceTag}-${notice.updated_at}`

    const options = {
      id: toastId,
      duration: isEsi1 ? 12000 : 9000,
      icon: isEsi1
        ? <Siren className='size-4 shrink-0' aria-hidden='true' />
        : <BellRing className='size-4 shrink-0' aria-hidden='true' />,
      description: (
        <div className='mt-0.5 space-y-1 text-xs leading-relaxed'>
          {patientSummary && <p className='font-semibold'>{patientSummary}</p>}
          {detailText && <p>{detailText}</p>}
          {reasonText && (
            <p className='opacity-90'>
              {en ? 'Note:' : 'Ghi chú:'} {reasonText}
            </p>
          )}
        </div>
      ),
      action: notice.visit_code
        ? {
          label: en ? 'View patient' : 'Xem bệnh nhân',
          onClick: () => {
            router.push(`/${role}/luot-cap-cuu/${encodeURIComponent(notice.visit_code!)}`)
          }
        }
        : undefined
    }

    if (isEsi1) {
      toast.error(heading, options)

      return
    }

    if (notice.esi === 2) {
      toast.warning(heading, options)

      return
    }

    toast.info(heading, options)
  }, [en, locale, role, router])

  const requestBrowserPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return

    try {
      const next = await Notification.requestPermission()

      setPermission(next)
    } catch {
      setPermission(readNotificationPermission())
    }
  }, [])

  const notifyBrowser = useCallback((notice: Notice) => {
    if (readNotificationPermission() !== 'granted') return

    const message = formatNoticeMessage(notice, locale)
    const reason = localizeNotificationReason(notice.reason, locale)

    const title = notice.patient_name
      ? `${notice.patient_name}${notice.esi ? ` · ESI ${notice.esi}` : ''}`
      : (locale === 'en' ? 'Emergency Department Alert' : 'Thông báo khoa cấp cứu')

    const body = [message, reason ? `${locale === 'en' ? 'Note' : 'Ghi chú'}: ${reason}` : ''].filter(Boolean).join('\n')

    const browserNotice = new Notification(title, {
      body,
      tag: notice.event_key,
      icon: '/images/sidebar/logo-header.png'
    })

    browserNotice.onclick = () => {
      window.focus()
      browserNotice.close()
      if (notice.visit_code) router.push(`/${role}/luot-cap-cuu/${encodeURIComponent(notice.visit_code)}`)
    }
  }, [locale, role, router])

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
  }, [])

  useEffect(() => {
    const refresh = () => setRevision(value => value + 1)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    const pollIntervalMs = realtimeStatus === 'connected' ? 10000 : 4000
    const pollTimer = window.setInterval(refresh, pollIntervalMs)

    window.addEventListener('app:refresh', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(pollTimer)
      window.removeEventListener('app:refresh', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [realtimeStatus])

  useEffect(() => {
    let active = true

    api<Notice[]>('/api/v1/notifications').then(data => {
      if (!active) return

      const nowMs = Date.now()
      const freshByVisit = new Map<string, Notice>()

      data.forEach(notice => {
        const isUnread = !notice.is_read && notice.status !== 'resolved'
        const isNewVersion = seenVersionsRef.current.get(notice.id) !== notice.updated_at

        if (!isUnread) return

        const allowedForRole = shouldNotifyRoleForAlert(role, notice.event_key)
        const selfTriggered = isSelfTriggeredTriageNotice(notice.visit_id || notice.id, notice.event_key)

        if (!allowedForRole || selfTriggered) return

        if (initializedRef.current && isNewVersion) {
          notifyBrowser(notice)
        }

        const updatedMs = Date.parse(notice.updated_at)
        const isFreshOnMount = !initializedRef.current && Number.isFinite(updatedMs) && nowMs - updatedMs <= 180_000

        if ((initializedRef.current && isNewVersion) || isFreshOnMount) {
          const groupKey = notice.visit_id || notice.id
          const current = freshByVisit.get(groupKey)

          if (!current || noticeSourcePriority(notice.event_key) > noticeSourcePriority(current.event_key)) {
            freshByVisit.set(groupKey, notice)
          }
        }
      })

      let hasNewCritical = false
      let hasNewAiReview = false

      freshByVisit.forEach(notice => {
        const sourceTag = notice.event_key.split(':', 1)[0] || 'alert'
        const dedupeKey = `${notice.visit_id || notice.id}:${sourceTag}:${notice.updated_at}`

        if (alertedEsi1Ref.current.has(dedupeKey)) return

        alertedEsi1Ref.current.add(dedupeKey)
        notifyCornerAlert(notice)

        if (notice.esi === 1) hasNewCritical = true
        else hasNewAiReview = true
      })

      if (hasNewCritical || hasNewAiReview) {
        writeAlertedKeys(role, alertedEsi1Ref.current)
        if (hasNewCritical) playCriticalEsiSound()
        else playAiReviewSound()
      }

      initializedRef.current = true
      seenVersionsRef.current = new Map(data.map(notice => [notice.id, notice.updated_at]))
      setNotices(data)
    }).catch(error => {
      if (active && openRef.current) setError(error instanceof Error ? error.message : (en ? 'Unable to load notifications.' : 'Không thể tải thông báo.'))
    }).finally(() => {
      if (active) setLoading(false)
    })

    return () => {
      active = false
    }
  }, [revision, en, role, notifyBrowser, notifyCornerAlert])

  const markRead = useCallback(async (notice: Notice) => {
    setPending(notice.id)
    setError('')

    try {
      await api(`/api/v1/notifications/${notice.id}/read`, { method: 'PATCH' })
      setNotices(current => current.map(item => item.id === notice.id ? { ...item, is_read: true, status: 'read' } : item))
      window.dispatchEvent(new Event('app:refresh'))
    } catch (error) {
      setError(error instanceof Error ? error.message : (en ? 'Unable to mark as read.' : 'Không thể đánh dấu đã đọc.'))
    } finally {
      setPending(null)
    }
  }, [en])

  const unread = notices.filter(notice => !notice.is_read && notice.status !== 'resolved').length
  const visible = unreadOnly ? notices.filter(notice => !notice.is_read && notice.status !== 'resolved') : notices

  return (
    <Sheet open={open} onOpenChange={nextOpen => {
      if (nextOpen) {
        unlockAlertAudio()
        setLoading(true)
        setError('')
        setRevision(value => value + 1)
        if (permission === 'default') void requestBrowserPermission()
      }

      setOpen(nextOpen)
    }}>
      <Tooltip>
        <TooltipTrigger render={<span className='inline-flex' />}>
          <SheetTrigger render={<Button variant='ghost' size='icon' aria-label={en ? 'Notifications' : 'Thông báo'} className='relative size-10 rounded-full bg-card text-foreground transition-colors hover:bg-muted' />}>
            <NotificationIcon className='size-5' />
            {unread > 0 && <span className='absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-500 ring-2 ring-card' />}
          </SheetTrigger>
        </TooltipTrigger>
        <TooltipContent side='bottom' sideOffset={10}>{en ? 'Notifications' : 'Thông báo'}</TooltipContent>
      </Tooltip>
      <SheetContent side='right' className='notifications-drawer gap-0 overflow-hidden border border-border/50 shadow-2xl'>
        <SheetHeader className='sr-only'>
          <SheetTitle className='text-xl font-semibold'>{en ? 'Notifications' : 'Thông báo'}</SheetTitle>
          <SheetDescription>{loading ? (en ? 'Updating notifications…' : 'Đang cập nhật thông báo…') : (en ? `${unread} unread notifications` : `${unread} thông báo chưa đọc`)}</SheetDescription>
        </SheetHeader>
        <div className='flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-3 pr-14'>
          <Button size='sm' variant={unreadOnly ? 'ghost' : 'secondary'} className='rounded-full' aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>{en ? 'All' : 'Tất cả'}</Button>
          <Button size='sm' variant={unreadOnly ? 'secondary' : 'ghost'} className='rounded-full' aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>{en ? 'Unread' : 'Chưa đọc'}</Button>
          <Button size='icon-sm' variant='ghost' className='ml-auto rounded-full' aria-label={en ? 'Refresh notifications' : 'Làm mới thông báo'} disabled={loading} onClick={reload}><RefreshCw className={cn('size-4', loading && 'animate-spin')} /></Button>
        </div>
        {permission === 'default' && (
          <div className='flex shrink-0 items-center justify-between gap-2 border-b border-border/60 bg-primary/5 px-4 py-2'>
            <span className='flex items-center gap-1.5 text-xs text-foreground'>
              <BellRing className='size-3.5 text-primary' aria-hidden='true' />
              {en ? 'Get browser alerts across tabs' : 'Nhận thông báo khi chuyển tab khác'}
            </span>
            <Button size='sm' variant='secondary' className='h-7 rounded-full px-3 text-xs' onClick={() => void requestBrowserPermission()}>
              {en ? 'Enable' : 'Bật ngay'}
            </Button>
          </div>
        )}
        {permission === 'denied' && (
          <div className='shrink-0 border-b border-border/60 bg-muted/50 px-4 py-2 text-xs text-muted-foreground'>
            {en ? 'Browser notifications are blocked — allow them in site settings.' : 'Trình duyệt đang chặn thông báo — hãy bật lại quyền thông báo trong cài đặt trang web.'}
          </div>
        )}
        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5'>
          {error && <p role='alert' className='mx-2 mb-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive'>{error}</p>}
          {loading && notices.length === 0 ? <p role='status' className='p-6 text-center text-sm text-muted-foreground'>{en ? 'Loading notifications…' : 'Đang tải thông báo…'}</p> : (
            <ul className='space-y-3'>
              {visible.map(notice => {
                const isUnread = !notice.is_read && notice.status !== 'resolved'
                const message = formatNoticeMessage(notice, locale)
                const reason = localizeNotificationReason(notice.reason, locale)

                return (
                  <li
                    key={notice.id}
                    className={cn(
                      'rounded-2xl border p-4 shadow-xs transition-colors',
                      isUnread
                        ? 'border-zinc-300 bg-linear-to-b from-zinc-300/80 via-zinc-100/70 to-card dark:border-zinc-700 dark:from-zinc-700/80 dark:via-zinc-800/70 dark:to-card'
                        : 'border-zinc-200/90 bg-linear-to-b from-zinc-200/85 via-zinc-100/45 to-card dark:border-zinc-800 dark:from-zinc-800/90 dark:via-zinc-900/50 dark:to-card'
                    )}
                  >
                    <div className='flex items-start justify-between gap-3'>
                      <div className='min-w-0'>
                        <div className='flex items-center gap-2'>
                          {isUnread && <span className='size-2 shrink-0 rounded-full bg-primary' aria-label={en ? 'Unread' : 'Chưa đọc'} />}
                          <p className='truncate text-[15px] font-semibold leading-snug text-foreground'>
                            {notice.patient_name || (en ? 'ED Notification' : 'Thông báo khoa cấp cứu')}
                          </p>
                        </div>
                        {notice.patient_code && (
                          <p className='mt-0.5 text-xs text-muted-foreground tabular-nums'>{notice.patient_code}</p>
                        )}
                      </div>
                      {notice.esi && <EsiBadge value={notice.esi} className='shrink-0' />}
                    </div>

                    <div className='mt-3 space-y-1.5'>
                      {message && (
                        <p className='text-sm font-medium leading-snug text-foreground'>
                          {message}
                        </p>
                      )}
                      {reason && (
                        <p className='text-sm leading-relaxed text-muted-foreground'>
                          {en ? 'Note:' : 'Ghi chú:'} <span className='text-foreground/85'>{reason}</span>
                        </p>
                      )}
                      <time
                        dateTime={notice.created_at}
                        title={dateTime(notice.created_at, locale)}
                        className='inline-flex items-center gap-1.5 pt-0.5 text-xs text-muted-foreground'
                      >
                        <Clock3 className='size-3.5' aria-hidden='true' />
                        {formatNoticeTime(notice.created_at, locale)}
                      </time>
                    </div>

                    <div className='mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3'>
                      {isUnread ? (
                        <Button
                          size='sm'
                          variant='ghost'
                          className='h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-foreground'
                          disabled={pending !== null}
                          onClick={() => void markRead(notice)}
                        >
                          <Check className='size-3.5' />
                          {pending === notice.id ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Mark as read' : 'Đánh dấu đã đọc')}
                        </Button>
                      ) : (
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
                            notice.status === 'resolved'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {notice.status === 'resolved' ? (en ? 'Resolved' : 'Đã xử lý') : (en ? 'Read' : 'Đã đọc')}
                        </span>
                      )}
                      {notice.visit_code && (
                        <Button
                          size='sm'
                          variant='outline'
                          className='h-8 rounded-full px-3.5 text-xs font-medium'
                          nativeButton={false}
                          render={
                            <Link
                              href={`/${role}/luot-cap-cuu/${encodeURIComponent(notice.visit_code)}`}
                              onClick={() => setOpen(false)}
                            />
                          }
                        >
                          {en ? 'View patient' : 'Xem bệnh nhân'}
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {!loading && !error && visible.length === 0 && <div className='flex flex-col items-center gap-3 px-4 py-14 text-center text-muted-foreground'><Bell className='size-8 opacity-50' /><p className='text-sm'>{unreadOnly ? (en ? 'All notifications read.' : 'Bạn đã đọc hết thông báo.') : (en ? 'No notifications yet.' : 'Chưa có thông báo.')}</p></div>}
        </div>
        <div className='shrink-0 border-t border-border/60 p-4'>
          <Button variant='outline' className='w-full rounded-full' nativeButton={false} render={<Link href={`/${role}/canh-bao`} onClick={() => setOpen(false)} />}>{en ? 'View all alerts' : 'Xem tất cả cảnh báo'}</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
