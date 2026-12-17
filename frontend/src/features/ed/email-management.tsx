'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { Clock3, Eye, Mail, RefreshCw, Search, Send, ShieldCheck, Users, X } from 'lucide-react'
import { toast } from 'sonner'

import { AppSelect } from '@/components/ui/app-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { dateTime, relativeDateTime } from '@/features/ed/types'
import { flushClientErrors, reportClientError } from '@/lib/api'
import { useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

type Recipient = { id: string; email: string; status: string; error?: string | null; sent_at?: string | null }
type Campaign = {
  id: string
  subject: string
  html_body: string
  created_by: string
  created_at: string
  queued: number
  sending: number
  sent: number
  failed: number
  recipients: Recipient[]
}
type Person = { id: string; email: string; full_name: string; account_status: string }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = String(init?.method ?? 'GET').toUpperCase()
  const fullPath = `/api/v1${path}`
  let response: Response

  try {
    response = await fetch(`/api/backend${fullPath}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
      cache: 'no-store'
    })
  } catch (err) {
    reportClientError({
      action: 'CONNECTION_ERROR',
      error_code: 'NETWORK_ERROR',
      status_code: 0,
      method,
      path: fullPath,
      message: `Không thể kết nối máy chủ khi ${method} ${fullPath}. Dữ liệu chưa được thay đổi.`,
      technical_detail: err instanceof Error ? err.message : 'Browser fetch failure'
    })
    throw new Error('Không thể kết nối máy chủ. Dữ liệu chưa được thay đổi.')
  }

  const body = await response.json().catch(() => ({}))

  if (!response.ok) {
    if (!response.headers.get('X-Request-ID') || body.detail === 'BACKEND_UNAVAILABLE') {
      const code = typeof body.error_code === 'string' ? body.error_code : typeof body.detail === 'string' ? body.detail : `HTTP_${response.status}`

      reportClientError({
        action: code === 'TIMEOUT' ? 'CLIENT_TIMEOUT' : 'CONNECTION_ERROR',
        error_code: code,
        status_code: response.status,
        method,
        path: fullPath,
        message: `Không thể kết nối máy chủ backend (${code}) khi ${method} ${fullPath}. Dữ liệu chưa được thay đổi.`,
        technical_detail: typeof body.error_reason === 'string' ? body.error_reason : `Proxy status ${response.status}`
      })
    }

    throw new Error(
      body.detail === 'BACKEND_UNAVAILABLE'
        ? 'Không thể kết nối máy chủ. Dữ liệu chưa được thay đổi.'
        : typeof body.detail === 'string'
          ? body.detail
          : 'Không thể hoàn tất thao tác.'
    )
  }

  void flushClientErrors()

  return body as T
}

const statusLabel: Record<string, string> = {
  queued: 'Đang chờ',
  sending: 'Đang gửi',
  sent: 'Đã gửi',
  failed: 'Thất bại'
}

const statusTone: Record<string, string> = {
  queued: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  sending: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300',
  sent: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  failed: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
}

const accountStatusLabel: Record<string, string> = {
  active: 'Đang hoạt động',
  locked: 'Đã khóa',
  pending: 'Chờ kích hoạt'
}

export function EmailManagement() {
  const locale = useLocale()
  const en = locale === 'en'

  const statusText: Record<string, string> = en
    ? { queued: 'Queued', sending: 'Sending', sent: 'Sent', failed: 'Failed' }
    : statusLabel

  const accountText: Record<string, string> = en
    ? { active: 'Active', locked: 'Locked', pending: 'Pending' }
    : accountStatusLabel

  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [selected, setSelected] = useState<Campaign | null>(null)
  const [composing, setComposing] = useState(false)
  const [subject, setSubject] = useState('')
  const [html, setHtml] = useState('<h2>Thông báo từ TriageFlow</h2><p>Nội dung thông báo của bạn.</p>')
  const [query, setQuery] = useState('')
  const [historyStatus, setHistoryStatus] = useState('')
  const [historyAfter, setHistoryAfter] = useState('')
  const [historyBefore, setHistoryBefore] = useState('')
  const [status, setStatus] = useState('all')
  const [after, setAfter] = useState('')
  const [before, setBefore] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [recipientCount, setRecipientCount] = useState(0)
  const count = selectedIds.length ? selectedIds.length : recipientCount
  const [showPreview, setShowPreview] = useState(false)
  const [showSentBody, setShowSentBody] = useState(false)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const historyParams = new URLSearchParams({ q: query })

      if (historyStatus) historyParams.set('status', historyStatus)
      if (historyAfter) historyParams.set('from_at', new Date(historyAfter).toISOString())
      if (historyBefore) historyParams.set('to_at', new Date(`${historyBefore}T23:59:59`).toISOString())

      const [history, directory] = await Promise.all([
        request<Campaign[]>(`/email-campaigns?${historyParams}`),
        request<{ items: Person[] }>('/users/directory?limit=100&sort=asc')
      ])

      setCampaigns(history)
      setPeople(directory.items)
      setSelected(current => (current ? history.find(row => row.id === current.id) ?? history[0] ?? null : history[0] ?? null))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to load email data.' : 'Không tải được dữ liệu email.'))
    }
  }, [query, historyStatus, historyAfter, historyBefore, en])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [refresh])

  useEffect(() => {
    if (selectedIds.length) return

    const params = new URLSearchParams()

    if (status !== 'all') params.set('account_status', status)
    if (after) params.set('created_after', new Date(after).toISOString())
    if (before) params.set('created_before', new Date(`${before}T23:59:59`).toISOString())

    void request<{ count: number }>(`/email-campaigns/recipient-count?${params}`)
      .then(value => setRecipientCount(value.count))
      .catch(() => setRecipientCount(0))
  }, [selectedIds, status, after, before])

  const filteredPeople = useMemo(
    () => people.filter(person => status === 'all' || person.account_status === status),
    [people, status]
  )

  async function submit() {
    if (!subject.trim() || !html.trim() || count === 0) return
    if (!window.confirm(en ? `Queue ${count} individual emails for sending?` : `Xác nhận đưa ${count} email vào hàng đợi gửi? Mỗi người nhận sẽ được gửi riêng.`)) return
    setBusy(true)

    try {
      const payload: Record<string, unknown> = { subject, html_body: html }

      if (selectedIds.length) {
        payload.recipient_ids = selectedIds
      } else {
        if (status !== 'all') payload.account_status = status
        if (after) payload.created_after = new Date(after).toISOString()
        if (before) payload.created_before = new Date(`${before}T23:59:59`).toISOString()
      }

      const result = await request<{ recipient_count: number }>('/email-campaigns', {
        method: 'POST',
        body: JSON.stringify(payload)
      })

      toast.success(en ? `Queued ${result.recipient_count} emails.` : `Đã xếp ${result.recipient_count} email vào hàng đợi.`)
      setSubject('')
      setSelectedIds([])
      setComposing(false)
      setShowPreview(false)
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to send email.' : 'Không gửi được email.'))
    } finally {
      setBusy(false)
    }
  }

  async function retry(campaign: Campaign) {
    try {
      const result = await request<{ queued: number }>(`/email-campaigns/${campaign.id}/retry-failed`, { method: 'POST' })

      toast.success(en ? `Re-queued ${result.queued} failed emails.` : `Đã xếp lại ${result.queued} email lỗi.`)
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to retry.' : 'Không thể gửi lại.'))
    }
  }

  async function resend(person: Recipient, campaign: Campaign) {
    try {
      await request(`/users/${person.id}/email-deliveries/${campaign.id}/resend`, { method: 'POST' })
      toast.success(en ? `Queued resend to ${person.email}.` : `Đã xếp email gửi riêng đến ${person.email}.`)
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to resend email.' : 'Không thể gửi lại email.'))
    }
  }

  const showingCompose = composing || !selected

  return (
    <section className='flex min-h-[calc(100vh-10rem)] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-none'>
      <header className='flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4'>
        <div className='flex items-center gap-3'>
          <span className='grid size-10 place-items-center rounded-xl bg-primary/10 text-primary'>
            <Mail className='size-5' />
          </span>
          <div>
            <h1 className='text-lg font-semibold tracking-tight'>{en ? 'Email Management' : 'Quản lý Email'}</h1>
            <p className='text-xs text-muted-foreground'>{en ? 'Compose, send individually, and track delivery campaigns' : 'Soạn, gửi riêng từng người nhận và theo dõi trạng thái chiến dịch'}</p>
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          <span className='hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex'>
            <ShieldCheck className='size-4 text-emerald-600' />
            {en ? 'Admin only · individual delivery' : 'Chỉ Admin · gửi riêng từng người nhận'}
          </span>
          <Button
            className='rounded-xl'
            onClick={() => {
              setComposing(true)
              setShowPreview(false)
            }}
          >
            <Send className='size-4' />
            {en ? 'New Email' : 'Soạn email mới'}
          </Button>
        </div>
      </header>

      <div className='grid min-h-0 flex-1 lg:grid-cols-[340px_minmax(0,1fr)]'>
        <aside className='flex min-h-[300px] flex-col border-b border-border/70 bg-muted/10 lg:border-r lg:border-b-0'>
          <div className='space-y-2.5 border-b border-border/70 p-3.5'>
            <div className='flex items-center justify-between gap-2 px-0.5'>
              <span className='inline-flex items-center gap-1.5 text-xs font-semibold text-foreground'>
                <Clock3 className='size-3.5 text-primary' />
                {en ? 'Sent History' : 'Lịch sử gửi'} ({campaigns.length})
              </span>
              <Button variant='ghost' size='icon-sm' className='rounded-lg' aria-label={en ? 'Reload history' : 'Tải lại lịch sử'} onClick={() => void refresh()}>
                <RefreshCw className='size-3.5' />
              </Button>
            </div>
            <div className='relative'>
              <Search className='pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground' />
              <Input
                aria-label={en ? 'Search history' : 'Tìm lịch sử'}
                placeholder={en ? 'Search email subject…' : 'Tìm tiêu đề email…'}
                value={query}
                onChange={event => setQuery(event.target.value)}
                className='h-9 bg-card pl-9 text-sm shadow-none'
              />
            </div>
            <AppSelect
              ariaLabel={en ? 'Filter delivery status' : 'Lọc trạng thái lịch sử'}
              value={historyStatus}
              triggerClassName='h-9 bg-card text-xs'
              options={[
                { value: '', label: en ? 'All statuses' : 'Mọi trạng thái' },
                { value: 'queued', label: en ? 'Queued' : 'Đang chờ' },
                { value: 'sending', label: en ? 'Sending' : 'Đang gửi' },
                { value: 'sent', label: en ? 'Sent' : 'Đã gửi' },
                { value: 'failed', label: en ? 'Failed' : 'Thất bại' }
              ]}
              onChange={setHistoryStatus}
            />
            <div className='grid grid-cols-2 gap-1.5'>
              <Input type='date' aria-label={en ? 'From date' : 'Lịch sử từ ngày'} value={historyAfter} onChange={e => setHistoryAfter(e.target.value)} className='h-8 bg-card px-2 text-xs shadow-none' />
              <Input type='date' aria-label={en ? 'To date' : 'Lịch sử đến ngày'} value={historyBefore} onChange={e => setHistoryBefore(e.target.value)} className='h-8 bg-card px-2 text-xs shadow-none' />
            </div>
          </div>

          <div className='min-h-0 flex-1 overflow-y-auto'>
            {campaigns.map(campaign => {
              const isSelected = !showingCompose && selected?.id === campaign.id

              return (
                <button
                  key={campaign.id}
                  type='button'
                  onClick={() => {
                    setSelected(campaign)
                    setComposing(false)
                    setShowPreview(false)
                    setShowSentBody(false)
                  }}
                  className={cn(
                    'w-full border-b border-border/60 border-l-2 px-4 py-3 text-left transition-colors hover:bg-muted/40',
                    isSelected ? 'border-l-primary bg-primary/[0.06]' : 'border-l-transparent'
                  )}
                >
                  <div className='flex items-start justify-between gap-2'>
                    <span className='truncate text-sm font-semibold text-foreground'>{campaign.subject}</span>
                    <span className='shrink-0 text-[11px] text-muted-foreground' title={dateTime(campaign.created_at, locale)}>
                      {relativeDateTime(campaign.created_at, locale)}
                    </span>
                  </div>
                  <div className='mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
                    <span className='font-medium text-emerald-700 dark:text-emerald-400'>{campaign.sent} {en ? 'sent' : 'đã gửi'}</span>
                    <span>·</span>
                    <span>{campaign.sending + campaign.queued} {en ? 'queued' : 'chờ'}</span>
                    {campaign.failed > 0 && (
                      <>
                        <span>·</span>
                        <span className='font-medium text-rose-600 dark:text-rose-400'>{campaign.failed} {en ? 'failed' : 'lỗi'}</span>
                      </>
                    )}
                  </div>
                </button>
              )
            })}
            {!campaigns.length && (
              <p className='p-6 text-center text-sm text-muted-foreground'>{en ? 'No sent campaigns yet.' : 'Chưa có lịch sử gửi.'}</p>
            )}
          </div>
        </aside>

        <main className='min-w-0 p-5 sm:p-6'>
          {!showingCompose && selected ? (
            <div className='space-y-5'>
              <div className='flex flex-wrap items-start justify-between gap-3 border-b border-border/70 pb-4'>
                <div className='min-w-0'>
                  <p className='text-xs text-muted-foreground' title={dateTime(selected.created_at, locale)}>
                    {en ? 'Campaign details' : 'Chi tiết chiến dịch'} · {selected.created_by} · {relativeDateTime(selected.created_at, locale)}
                  </p>
                  <h2 className='mt-1 text-xl font-semibold tracking-tight break-words'>{selected.subject}</h2>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button variant='outline' size='sm' className='rounded-xl' onClick={() => setShowSentBody(value => !value)}>
                    <Eye className='size-4' />
                    {showSentBody ? (en ? 'Hide content' : 'Ẩn nội dung') : (en ? 'View content' : 'Xem nội dung')}
                  </Button>
                  <Button variant='outline' size='sm' className='rounded-xl' onClick={() => void retry(selected)} disabled={!selected.failed}>
                    <RefreshCw className='size-4' />
                    {en ? 'Retry failed' : 'Gửi lại email lỗi'}
                  </Button>
                </div>
              </div>

              <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
                <Metric label={en ? 'Sent' : 'Đã gửi'} value={selected.sent} tone='text-emerald-700 dark:text-emerald-400' />
                <Metric label={en ? 'Sending' : 'Đang gửi'} value={selected.sending} tone='text-indigo-700 dark:text-indigo-400' />
                <Metric label={en ? 'Queued' : 'Đang chờ'} value={selected.queued} tone='text-sky-700 dark:text-sky-400' />
                <Metric label={en ? 'Failed' : 'Thất bại'} value={selected.failed} tone='text-rose-700 dark:text-rose-400' />
              </div>

              {showSentBody && (
                <div className='overflow-hidden rounded-xl border border-border/80 bg-white'>
                  <div className='border-b bg-muted/20 px-4 py-2 text-xs text-muted-foreground'>{en ? 'Sent email body' : 'Nội dung email đã gửi'}</div>
                  <iframe title={en ? 'Sent email body' : 'Nội dung email đã gửi'} sandbox='' srcDoc={selected.html_body} className='h-72 w-full bg-white' />
                </div>
              )}

              <div>
                <div className='mb-2.5 flex items-center justify-between'>
                  <h3 className='text-sm font-semibold'>{en ? 'Recipients' : 'Danh sách người nhận'} ({selected.recipients.length})</h3>
                </div>
                <div className='max-h-[48vh] divide-y divide-border/60 overflow-auto rounded-xl border border-border/80'>
                  {selected.recipients.map(person => (
                    <div key={person.id} className='flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/20'>
                      <div className='min-w-0'>
                        <p className='truncate text-sm font-medium text-foreground'>{person.email}</p>
                        <div className='mt-1 flex flex-wrap items-center gap-2'>
                          <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', statusTone[person.status] ?? 'bg-muted text-muted-foreground')}>
                            {statusText[person.status] ?? person.status}
                          </span>
                          {person.error && <span className='text-xs text-rose-600 dark:text-rose-400'>{person.error}</span>}
                        </div>
                      </div>
                      <Button size='sm' variant='ghost' className='shrink-0 rounded-xl text-xs' onClick={() => void resend(person, selected)}>
                        <RefreshCw className='size-3.5' />
                        {en ? 'Resend' : 'Gửi lại'}
                      </Button>
                    </div>
                  ))}
                  {!selected.recipients.length && (
                    <p className='p-6 text-center text-sm text-muted-foreground'>{en ? 'No recipients in this campaign.' : 'Không có người nhận trong chiến dịch này.'}</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className='space-y-5'>
              <div className='flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4'>
                <div>
                  <p className='text-xs text-muted-foreground'>{en ? 'New message' : 'Thư mới'}</p>
                  <h2 className='mt-0.5 text-xl font-semibold tracking-tight'>{en ? 'Compose Notification' : 'Soạn thông báo'}</h2>
                </div>
                <div className='flex items-center gap-2'>
                  <span className='inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary'>
                    <Users className='size-3.5' />
                    {count} {en ? 'recipients' : 'người nhận'}
                  </span>
                  {selected && (
                    <Button variant='ghost' size='sm' className='rounded-xl' onClick={() => setComposing(false)}>
                      {en ? 'Back to history' : 'Xem lịch sử'}
                    </Button>
                  )}
                </div>
              </div>

              <div className='space-y-4'>
                <div>
                  <label className='block text-sm font-medium'>
                    {en ? 'Recipients' : 'Người nhận'} <span className='font-normal text-muted-foreground'>· {en ? 'select users or filter by group' : 'chọn trực tiếp hoặc lọc theo nhóm'}</span>
                  </label>
                  <div className='mt-2 grid gap-2 sm:grid-cols-3'>
                    <AppSelect
                      value={status}
                      triggerClassName='h-9'
                      options={[
                        { value: 'all', label: en ? 'All statuses' : 'Tất cả trạng thái' },
                        { value: 'active', label: en ? 'Active' : 'Đang hoạt động' },
                        { value: 'locked', label: en ? 'Locked' : 'Đã khóa' },
                        { value: 'pending', label: en ? 'Pending' : 'Chờ kích hoạt' }
                      ]}
                      onChange={val => {
                        setStatus(val)
                        setSelectedIds([])
                      }}
                    />
                    <Input
                      type='date'
                      aria-label={en ? 'Created after' : 'Tạo từ ngày'}
                      value={after}
                      onChange={e => {
                        setAfter(e.target.value)
                        setSelectedIds([])
                      }}
                    />
                    <Input
                      type='date'
                      aria-label={en ? 'Created before' : 'Đến ngày'}
                      value={before}
                      onChange={e => {
                        setBefore(e.target.value)
                        setSelectedIds([])
                      }}
                    />
                  </div>
                  <details className='mt-2.5 rounded-xl border border-border/80'>
                    <summary className='cursor-pointer px-3.5 py-2.5 text-sm font-medium'>
                      {en ? `Select individual recipients (${selectedIds.length} selected)` : `Chọn từng người nhận (${selectedIds.length} đã chọn)`}
                    </summary>
                    <div className='max-h-44 overflow-auto border-t border-border/70 p-2'>
                      {filteredPeople.map(person => (
                        <label key={person.id} className='flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted/50'>
                          <input
                            type='checkbox'
                            checked={selectedIds.includes(person.id)}
                            onChange={e =>
                              setSelectedIds(prev => (e.target.checked ? [...prev, person.id] : prev.filter(id => id !== person.id)))
                            }
                            className='size-4 accent-primary'
                          />
                          <span className='min-w-0 flex-1 truncate'>
                            {person.full_name} · <span className='text-muted-foreground'>{person.email}</span>
                          </span>
                          <span className='text-xs text-muted-foreground'>
                            {accountText[person.account_status] ?? person.account_status}
                          </span>
                        </label>
                      ))}
                    </div>
                  </details>
                </div>

                <label className='block text-sm font-medium'>
                  {en ? 'Subject' : 'Tiêu đề'}
                  <Input
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    maxLength={250}
                    placeholder={en ? 'e.g. Scheduled maintenance notice' : 'Ví dụ: Lịch bảo trì hệ thống'}
                    className='mt-1.5'
                  />
                </label>

                <label className='block text-sm font-medium'>
                  {en ? 'HTML Content' : 'Nội dung HTML'}
                  <Textarea
                    value={html}
                    onChange={e => setHtml(e.target.value)}
                    className='mt-1.5 min-h-48 font-mono text-xs'
                    placeholder={en ? '<p>Email content...</p>' : '<p>Nội dung email...</p>'}
                  />
                  <span className='mt-1.5 block text-xs font-normal text-muted-foreground'>
                    {en ? 'HTML is sanitized server-side. Never include passwords or verification codes.' : 'HTML được lọc an toàn ở máy chủ. Không nhập mật khẩu hoặc mã xác thực.'}
                  </span>
                </label>

                <div className='flex flex-wrap justify-end gap-2'>
                  <Button variant='outline' className='rounded-xl' onClick={() => setShowPreview(value => !value)}>
                    {showPreview ? <X className='size-4' /> : <Eye className='size-4' />}
                    {showPreview ? (en ? 'Hide preview' : 'Đóng xem trước') : (en ? 'Preview' : 'Xem trước')}
                  </Button>
                  <Button className='rounded-xl' onClick={() => void submit()} disabled={busy || !subject.trim() || count === 0}>
                    <Send className='size-4' />
                    {busy ? (en ? 'Queueing…' : 'Đang xếp hàng…') : (en ? `Send · ${count}` : `Xác nhận gửi · ${count}`)}
                  </Button>
                </div>

                {showPreview && (
                  <div className='overflow-hidden rounded-xl border bg-white'>
                    <div className='border-b bg-muted/20 px-4 py-2 text-xs text-muted-foreground'>
                      {en ? 'Preview' : 'Xem trước'} · {subject || (en ? 'No subject' : 'Chưa có tiêu đề')}
                    </div>
                    <iframe title={en ? 'Email preview' : 'Xem trước nội dung email'} sandbox='' srcDoc={html} className='h-80 w-full bg-white' />
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </section>
  )
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className='rounded-xl border border-border/70 bg-muted/20 p-3.5'>
      <p className={cn('text-2xl font-semibold tabular-nums', tone)}>{value}</p>
      <p className='mt-0.5 text-xs text-muted-foreground'>{label}</p>
    </div>
  )
}
