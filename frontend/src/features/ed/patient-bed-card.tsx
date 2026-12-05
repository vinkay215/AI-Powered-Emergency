'use client'

import { useState } from 'react'

import { usePathname } from 'next/navigation'
import { BedDouble, ArrowRightLeft, LogOut } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { BedMap } from './bed-map'
import type { Bed, Detail, Role } from './types'
import { bedZoneLabels, dispositions } from './types'
import { Panel } from './ui'

export function PatientBedCard({ detail, beds, permissions, busy, onAction }: {
  detail: Detail
  beds: Bed[]
  permissions: string[]
  busy: boolean
  onAction: (path: string, payload?: unknown, message?: string) => Promise<boolean>
}) {
  const [open, setOpen] = useState(false)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [disposition, setDisposition] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [transferReason, setTransferReason] = useState('')
  const [error, setError] = useState('')
  const pathname = usePathname()
  const role = pathname.split('/')[1] as Role
  const current = beds.find(bed => bed.visit_id === detail.id)
  const selected = beds.find(bed => bed.id === selectedId)
  const available = selected?.status === 'available' && !selected.visit_id
  const canAssign = detail.status !== 'completed' && permissions.includes('bed.assign')
  const canComplete = canAssign && permissions.includes('visit.complete')

  async function assign() {
    if (!selected || !available || busy) return
    const reason = transferReason.trim()
    if (detail.bed_code && reason.length < 3) {
      setError('Vui lòng ghi lý do chuyển giường (ít nhất 3 ký tự).')
      return
    }

    const success = await onAction(`/api/v1/beds/${selected.id}/${detail.bed_code ? 'transfer' : 'assignments'}`, { visit_id: detail.id, ...(detail.bed_code ? { reason } : {}) }, `Đã ${detail.bed_code ? 'chuyển sang' : 'gán'} ${selected.resource_type === 'room' ? 'phòng' : 'giường'} ${selected.bed_code}.`)

    if (success) {
      setOpen(false)
      setSelectedId(null)
      setTransferReason('')
      setError('')
    } else {
      setSelectedId(null)
      setError('Chưa thể gán hoặc chuyển giường. Vui lòng kiểm tra danh sách và chọn lại.')
    }
  }

  return (
    <Panel title='Giường & điều phối' headerClassName='border-0 bg-transparent px-4 pt-3 pb-0 sm:px-4 sm:pt-3 sm:pb-0' contentClassName='space-y-3 p-4 pt-3 sm:p-4 sm:pt-3'>
      <div className='flex items-center gap-3 rounded-xl bg-muted/40 p-3'>
        <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'><BedDouble className='size-5' aria-hidden='true' /></span>
        <div className='min-w-0'>
          <p className='text-sm font-semibold'>{detail.bed_code ? `${current?.resource_type === 'room' ? 'Phòng' : 'Giường'} ${detail.bed_code}` : 'Chưa gán giường'}</p>
          <p className='mt-0.5 text-xs text-muted-foreground'>{current ? bedZoneLabels[current.zone] ?? (current.resource_type === 'room' ? 'Phòng điều trị' : current.zone) : detail.status === 'completed' ? 'Lượt khám đã kết thúc' : 'Chọn giường/phòng trống để tiếp nhận'}</p>
        </div>
      </div>
      {canAssign && <div className='flex flex-col gap-2'>
        <Button className='w-full rounded-xl' disabled={busy} onClick={() => { setSelectedId(null); setTransferReason(''); setError(''); setOpen(true) }}><ArrowRightLeft className='size-4' />{detail.bed_code ? 'Chuyển giường' : 'Gán giường'}</Button>
        {detail.bed_code && <Button variant='outline' className='w-full rounded-xl' disabled={busy || !current} onClick={() => { if (current) void onAction(`/api/v1/beds/${current.id}/release`, undefined, 'Đã giải phóng giường.') }}><LogOut className='size-4' />Giải phóng giường</Button>}
      </div>}
      {canComplete && <div className='border-t border-border/60 pt-3'>
        <Button variant='outline' className='w-full rounded-xl text-xs' disabled={busy} onClick={() => { setDisposition(''); setError(''); setCompleteOpen(true) }}>Hoàn tất & giải phóng giường</Button>
      </div>}
      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent className='max-h-[85dvh] overflow-y-auto rounded-2xl'>
          <DialogHeader>
            <DialogTitle>Hoàn tất lượt khám</DialogTitle>
            <DialogDescription>Chọn phương án rời khoa cho {detail.patient_name}. {detail.bed_code ? `Giường ${detail.bed_code} sẽ được giải phóng khi xác nhận.` : 'Lượt khám sẽ kết thúc khi xác nhận.'}</DialogDescription>
          </DialogHeader>
          <fieldset disabled={busy}>
            <legend className='mb-3 text-sm font-medium'>Phương án rời khoa</legend>
            <div className='space-y-2'>
              {Object.entries(dispositions).map(([value, label]) => (
                <label key={value} className='flex cursor-pointer items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm transition-colors hover:bg-muted/40 has-checked:border-primary has-checked:bg-primary/5'>
                  <input type='radio' name='disposition' value={value} checked={disposition === value} onChange={() => setDisposition(value)} className='size-4 accent-primary' />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role='alert' className='text-xs text-destructive'>{error}</p>}
          <DialogFooter>
            <Button variant='outline' className='rounded-xl' onClick={() => setCompleteOpen(false)}>Hủy</Button>
            <Button className='rounded-xl' disabled={busy || !Object.hasOwn(dispositions, disposition)} onClick={async () => {
              const success = await onAction(`/api/v1/visits/${detail.id}/complete`, { disposition }, 'Đã hoàn tất lượt khám và giải phóng giường.')

              if (success) setCompleteOpen(false)
              else setError('Chưa thể hoàn tất lượt khám. Vui lòng thử lại.')
            }}>{busy ? 'Đang lưu…' : 'Xác nhận hoàn tất'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) { setSelectedId(null); setTransferReason(''); setError('') } }}>
        <DialogContent className='flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl'>
          <DialogHeader className='shrink-0 border-b border-border/60 px-5 py-4 pr-14'>
            <DialogTitle>{detail.bed_code ? 'Chuyển giường' : 'Gán giường'} cho {detail.patient_name}</DialogTitle>
            <DialogDescription>Chọn một giường hoặc phòng trống trên sơ đồ rồi xác nhận.</DialogDescription>
          </DialogHeader>
          <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain p-3'>
            <BedMap beds={beds} role={role} visits={[]} selection={{ selectedId, onSelect: bed => { setSelectedId(bed.id); setError('') }, disabled: busy }} />
          </div>
          {detail.bed_code && <div className='shrink-0 space-y-1.5 border-t border-border/60 px-5 py-3'>
            <Label htmlFor='transfer-reason'>Lý do chuyển giường <span className='text-destructive'>*</span></Label>
            <Textarea id='transfer-reason' value={transferReason} onChange={event => { setTransferReason(event.target.value); setError('') }} maxLength={500} rows={2} placeholder='Ví dụ: chuyển sang khu theo dõi phù hợp với tình trạng bệnh nhân' disabled={busy} required />
            <p className='text-xs text-muted-foreground'>Lý do được lưu cùng thời gian và điều dưỡng thực hiện trong nhật ký.</p>
          </div>}
          <DialogFooter className='shrink-0 flex-col items-stretch border-t border-border/60 bg-card px-5 py-4 sm:items-center'>
            <div className='min-w-0 flex-1'>
              <p className='text-sm font-medium'>{selected ? `Đã chọn: ${selected.resource_type === 'room' ? 'Phòng' : 'Giường'} ${selected.bed_code}` : 'Chưa chọn giường'}</p>
              {selected && <p className='mt-0.5 text-xs text-muted-foreground'>{bedZoneLabels[selected.zone] ?? selected.zone}{detail.bed_code ? ` · Chuyển từ ${detail.bed_code}` : ''}</p>}
              {selected && !available && <p role='alert' className='text-xs text-destructive'>Giường không còn trống. Vui lòng chọn lại.</p>}
              {error && <p role='alert' className='mt-1 text-xs text-destructive'>{error}</p>}
            </div>
            <Button variant='outline' className='rounded-xl' onClick={() => setOpen(false)}>Hủy</Button>
            <Button className='rounded-xl' disabled={busy || !available || Boolean(detail.bed_code && transferReason.trim().length < 3)} onClick={() => void assign()}>{busy ? 'Đang lưu…' : detail.bed_code ? 'Xác nhận chuyển giường' : 'Xác nhận gán giường'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
