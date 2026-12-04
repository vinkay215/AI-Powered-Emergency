'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Clock3, Mail, MailCheck, RefreshCw, Search, Send, ShieldCheck, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

type Recipient = { id: string; email: string; status: string; error?: string | null; sent_at?: string | null }
type Campaign = { id: string; subject: string; html_body: string; created_by: string; created_at: string; queued: number; sending: number; sent: number; failed: number; recipients: Recipient[] }
type Person = { id: string; email: string; full_name: string; account_status: string }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/api/v1${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers }, cache: 'no-store' })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Không thể hoàn tất thao tác.')
  return body as T
}

const statusLabel: Record<string, string> = { queued: 'Đang chờ', sending: 'Đang gửi', sent: 'Đã gửi', failed: 'Thất bại' }

export function EmailManagement() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [people, setPeople] = useState<Person[]>([])
  const [selected, setSelected] = useState<Campaign | null>(null)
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
  const [count, setCount] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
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
      setCampaigns(history); setPeople(directory.items)
      setSelected(current => current ? history.find(row => row.id === current.id) ?? current : history[0] ?? null)
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Không tải được dữ liệu email.') }
  }, [query, historyStatus, historyAfter, historyBefore])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (selectedIds.length) { setCount(selectedIds.length); return }
    const params = new URLSearchParams()
    if (status !== 'all') params.set('account_status', status)
    if (after) params.set('created_after', new Date(after).toISOString())
    if (before) params.set('created_before', new Date(`${before}T23:59:59`).toISOString())
    void request<{ count: number }>(`/email-campaigns/recipient-count?${params}`).then(value => setCount(value.count)).catch(() => setCount(0))
  }, [selectedIds, status, after, before])

  const filteredPeople = useMemo(() => people.filter(person => status === 'all' || person.account_status === status), [people, status])

  async function submit() {
    if (!subject.trim() || !html.trim() || count === 0) return
    if (!window.confirm(`Xác nhận đưa ${count} email vào hàng đợi gửi? Mỗi người nhận sẽ được gửi riêng.`)) return
    setBusy(true)
    try {
      const payload: Record<string, unknown> = { subject, html_body: html }
      if (selectedIds.length) payload.recipient_ids = selectedIds
      else {
        if (status !== 'all') payload.account_status = status
        if (after) payload.created_after = new Date(after).toISOString()
        if (before) payload.created_before = new Date(`${before}T23:59:59`).toISOString()
      }
      const result = await request<{ recipient_count: number }>('/email-campaigns', { method: 'POST', body: JSON.stringify(payload) })
      toast.success(`Đã xếp ${result.recipient_count} email vào hàng đợi.`); setSubject(''); setSelectedIds([]); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Không gửi được email.') }
    finally { setBusy(false) }
  }

  async function retry(campaign: Campaign) {
    try {
      const result = await request<{ queued: number }>(`/email-campaigns/${campaign.id}/retry-failed`, { method: 'POST' })
      toast.success(`Đã xếp lại ${result.queued} email lỗi.`); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Không thể gửi lại.') }
  }

  async function resend(person: Recipient, campaign: Campaign) {
    try {
      await request(`/users/${person.id}/email-deliveries/${campaign.id}/resend`, { method: 'POST' })
      toast.success(`Đã xếp email gửi riêng đến ${person.email}.`); await refresh()
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Không thể gửi lại email.') }
  }

  return (
    <section className='flex min-h-[calc(100vh-10rem)] flex-col overflow-hidden rounded-2xl border bg-card shadow-sm'>
      <header className='flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4'>
        <div className='flex items-center gap-3'><span className='grid size-10 place-items-center rounded-xl bg-primary/10 text-primary'><Mail /></span><div><h1 className='text-lg font-semibold'>Quản lý Email</h1><p className='text-xs text-muted-foreground'>Soạn, gửi và theo dõi thông báo hệ thống</p></div></div>
        <div className='flex items-center gap-2 text-xs text-muted-foreground'><ShieldCheck className='size-4 text-emerald-600'/> Chỉ Admin · gửi riêng từng người nhận</div>
      </header>
      <div className='grid min-h-0 flex-1 lg:grid-cols-[210px_minmax(240px,0.8fr)_minmax(440px,1.5fr)]'>
        <aside className='border-b p-3 lg:border-r lg:border-b-0'>
          <div className='mb-3 flex items-center gap-2 px-2 text-sm font-semibold'><MailCheck className='size-4 text-primary'/> Hộp thư đi</div>
          <div className='mb-2 flex items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-2 text-xs text-muted-foreground'><Clock3 className='size-4'/> Lịch sử gửi</div>
          <Button className='mt-2 w-full justify-start gap-2' onClick={() => { setSelected(null); setShowPreview(false) }}><Send className='size-4'/> Soạn email</Button>
          <div className='mt-6 rounded-xl border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground'>Bản quyền chưa có trong dữ liệu hệ thống nên hiện chưa hỗ trợ lọc theo giấy phép.</div>
        </aside>
        <section className='min-h-[300px] border-b lg:border-r lg:border-b-0'>
          <div className='space-y-2 border-b p-3'><div className='flex items-center gap-2'><Search className='size-4 text-muted-foreground'/><Input aria-label='Tìm lịch sử' placeholder='Tìm tiêu đề email' value={query} onChange={event => setQuery(event.target.value)} className='h-8 border-0 shadow-none focus-visible:ring-0'/><Button variant='ghost' size='icon-sm' aria-label='Tải lại lịch sử' onClick={() => void refresh()}><RefreshCw className='size-4'/></Button></div><select aria-label='Lọc trạng thái lịch sử' value={historyStatus} onChange={e => setHistoryStatus(e.target.value)} className='h-8 w-full rounded-md border bg-background px-2 text-xs'><option value=''>Mọi trạng thái</option><option value='queued'>Đang chờ</option><option value='sending'>Đang gửi</option><option value='sent'>Đã gửi</option><option value='failed'>Thất bại</option></select><div className='grid grid-cols-2 gap-1'><Input type='date' aria-label='Lịch sử từ ngày' value={historyAfter} onChange={e => setHistoryAfter(e.target.value)} className='h-8 px-1.5 text-xs'/><Input type='date' aria-label='Lịch sử đến ngày' value={historyBefore} onChange={e => setHistoryBefore(e.target.value)} className='h-8 px-1.5 text-xs'/></div></div>
          <div className='max-h-[70vh] overflow-y-auto'>
            {campaigns.map(campaign => <button key={campaign.id} onClick={() => { setSelected(campaign); setShowPreview(false) }} className={`w-full border-b px-4 py-3 text-left transition hover:bg-muted/50 ${selected?.id === campaign.id ? 'bg-primary/5' : ''}`}><span className='block truncate text-sm font-medium'>{campaign.subject}</span><span className='mt-1 block text-xs text-muted-foreground'>{new Date(campaign.created_at).toLocaleString('vi-VN')} · {campaign.sent} đã gửi · {campaign.sending + campaign.queued} chờ · {campaign.failed} lỗi</span></button>)}
            {!campaigns.length && <p className='p-5 text-sm text-muted-foreground'>Chưa có lịch sử gửi.</p>}
          </div>
        </section>
        <main className='min-w-0 p-4 sm:p-6'>
          {selected ? <div>
            <div className='flex flex-wrap items-center justify-between gap-3 border-b pb-4'><div><p className='text-xs text-muted-foreground'>Chi tiết chiến dịch · {selected.created_by}</p><h2 className='mt-1 text-xl font-semibold'>{selected.subject}</h2></div><Button variant='outline' onClick={() => void retry(selected)} disabled={!selected.failed}><RefreshCw className='mr-2 size-4'/> Gửi lại email lỗi</Button></div>
            <div className='mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4'><Metric label='Đã gửi' value={selected.sent} tone='text-emerald-700'/><Metric label='Đang gửi' value={selected.sending} tone='text-indigo-700'/><Metric label='Đang chờ' value={selected.queued} tone='text-blue-700'/><Metric label='Thất bại' value={selected.failed} tone='text-rose-700'/></div>
            <h3 className='mb-2 mt-6 text-sm font-semibold'>Người nhận</h3>
            <div className='max-h-[45vh] overflow-auto rounded-xl border'>{selected.recipients.map(person => <div key={person.id} className='flex items-center justify-between gap-3 border-b px-3 py-2.5 last:border-0'><div className='min-w-0'><p className='truncate text-sm'>{person.email}</p><p className={`text-xs ${person.status === 'failed' ? 'text-rose-600' : person.status === 'sent' ? 'text-emerald-600' : 'text-muted-foreground'}`}>{statusLabel[person.status] ?? person.status}{person.error ? ` · ${person.error}` : ''}</p></div><Button size='sm' variant='ghost' onClick={() => void resend(person, selected)}><RefreshCw className='mr-1 size-3.5'/> Gửi lại</Button></div>)}</div>
          </div> : <div>
            <div className='mb-5 flex items-center justify-between border-b pb-4'><div><p className='text-xs text-muted-foreground'>Thư mới</p><h2 className='text-xl font-semibold'>Soạn thông báo</h2></div><span className='rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary'><Users className='mr-1 inline size-4'/>{count} người nhận</span></div>
            <div className='space-y-4'>
              <label className='block text-sm font-medium'>Người nhận <span className='font-normal text-muted-foreground'>· chọn user hoặc lọc nhóm</span></label>
              <div className='grid gap-2 sm:grid-cols-3'><select value={status} onChange={e => { setStatus(e.target.value); setSelectedIds([]) }} className='h-9 rounded-md border bg-background px-2 text-sm'><option value='all'>Tất cả trạng thái</option><option value='active'>Đang hoạt động</option><option value='locked'>Đã khóa</option><option value='pending'>Chờ kích hoạt</option></select><Input type='date' aria-label='Tạo từ ngày' value={after} onChange={e => { setAfter(e.target.value); setSelectedIds([]) }}/><Input type='date' aria-label='Đến ngày' value={before} onChange={e => { setBefore(e.target.value); setSelectedIds([]) }}/></div>
              <details className='rounded-lg border'><summary className='cursor-pointer px-3 py-2 text-sm'>Chọn từng người nhận ({selectedIds.length} đã chọn)</summary><div className='max-h-40 overflow-auto border-t p-2'>{filteredPeople.map(person => <label key={person.id} className='flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted'><input type='checkbox' checked={selectedIds.includes(person.id)} onChange={e => setSelectedIds(prev => e.target.checked ? [...prev, person.id] : prev.filter(id => id !== person.id))}/><span className='min-w-0 flex-1 truncate'>{person.full_name} · {person.email}</span><span className='text-xs text-muted-foreground'>{person.account_status}</span></label>)}</div></details>
              <label className='block text-sm font-medium'>Tiêu đề<Input value={subject} onChange={e => setSubject(e.target.value)} maxLength={250} placeholder='Ví dụ: Lịch bảo trì hệ thống' className='mt-1.5'/></label>
              <label className='block text-sm font-medium'>Nội dung HTML<Textarea value={html} onChange={e => setHtml(e.target.value)} className='mt-1.5 min-h-48 font-mono text-xs' placeholder='<p>Nội dung email...</p>'/><span className='mt-1 block text-xs font-normal text-muted-foreground'>HTML được lọc an toàn ở máy chủ. Không nhập mật khẩu hoặc mã xác thực.</span></label>
              <div className='flex flex-wrap justify-end gap-2'><Button variant='outline' onClick={() => setShowPreview(value => !value)}>{showPreview ? <X className='mr-2 size-4'/> : null}{showPreview ? 'Đóng xem trước' : 'Xem trước'}</Button><Button onClick={() => void submit()} disabled={busy || !subject.trim() || count === 0}><Send className='mr-2 size-4'/>{busy ? 'Đang xếp hàng…' : `Xác nhận gửi · ${count}`}</Button></div>
              {showPreview && <div className='overflow-hidden rounded-xl border bg-white'><div className='border-b px-4 py-2 text-xs text-muted-foreground'>Xem trước · {subject || 'Chưa có tiêu đề'}</div><iframe title='Xem trước nội dung email' sandbox='' srcDoc={html} className='h-80 w-full bg-white'/></div>}
            </div>
          </div>}
        </main>
      </div>
    </section>
  )
}

function Metric({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className='rounded-xl border bg-muted/20 p-3'><p className={`text-xl font-semibold ${tone}`}>{value}</p><p className='text-xs text-muted-foreground'>{label}</p></div>
}
