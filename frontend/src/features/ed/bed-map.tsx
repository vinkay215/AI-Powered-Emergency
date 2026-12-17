'use client'

import { useState } from 'react'

import { createPortal } from 'react-dom'

import { useRouter } from 'next/navigation'

import { ContextMenu } from '@base-ui/react/context-menu'

import { BedDouble, ArrowUpRight, CircleCheck, BrushCleaning, LockKeyhole, Search, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { api } from '@/lib/api'
import { getBedZoneLabel, getStatusLabel, useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { Bed, Detail, Role, Visit } from './types'
import { Message, EsiBadge } from './ui'

const zoneConfig = [
  { code: 'Resus', description: 'G01–G04', accent: 'bg-rose-500' },
  { code: 'Acute', description: 'G05–G14', accent: 'bg-sky-500' },
  { code: 'Observation', description: 'G15–G20', accent: 'bg-violet-500' }
] as const

const states = {
  available: {
    icon: CircleCheck,
    dot: 'bg-[#dcfce7]',
    tone: 'text-emerald-700 dark:text-emerald-400',
    tile: 'bg-[#dcfce7] hover:bg-[#dcfce7] dark:bg-emerald-950/20 dark:hover:bg-emerald-950/20',
    iconTone: 'text-green-700 dark:text-emerald-400'
  },
  occupied: {
    icon: Users,
    dot: 'bg-sky-200',
    tone: 'text-sky-800 dark:text-sky-300',
    tile: 'bg-sky-200 hover:bg-sky-200 dark:bg-sky-950/60 dark:hover:bg-sky-950/60',
    iconTone: 'text-sky-700 dark:text-sky-300'
  },
  cleaning: {
    icon: BrushCleaning,
    dot: 'bg-amber-100',
    tone: 'text-amber-700 dark:text-amber-400',
    tile: 'bg-amber-100 hover:bg-amber-100 dark:bg-amber-950/35 dark:hover:bg-amber-950/35',
    iconTone: 'text-amber-600'
  },
  reserved: {
    icon: LockKeyhole,
    dot: 'bg-slate-400',
    tone: 'text-slate-700 dark:text-slate-300',
    tile: 'bg-slate-200 hover:bg-slate-200 dark:bg-slate-900/50 dark:hover:bg-slate-900/50',
    iconTone: 'text-slate-700 dark:text-slate-300'
  }
} as const

function searchText(value: string) {
  return value.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd')
}

export function BedMap({
  beds,
  role,
  visits,
  canManageBeds = false,
  onStatusChange,
  selection
}: {
  beds: Bed[]
  role: Role
  visits: Visit[]
  canManageBeds?: boolean
  onStatusChange?: (bed: Bed, status: 'available' | 'cleaning') => Promise<void>
  selection?: { selectedId: string | null; onSelect: (bed: Bed) => void; disabled?: boolean }
}) {
  const locale = useLocale()
  const en = locale === 'en'
  const router = useRouter()
  const [opening, setOpening] = useState<string | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [hover, setHover] = useState<{ visitId: string; x: number; y: number; patient?: Visit; failed?: boolean } | null>(null)
  const [patientCache, setPatientCache] = useState<Record<string, Visit>>({})
  const [query, setQuery] = useState('')
  const normalizedQuery = searchText(query.trim())

  const matches = normalizedQuery
    ? beds.filter(bed => bed.visit_id && [bed.patient_name, bed.patient_code, bed.visit_code, bed.bed_code].some(value => value && searchText(value).includes(normalizedQuery)))
    : []

  async function showPatient(bed: Bed, x: number, y: number) {
    if (!bed.visit_id) return
    const visitId = bed.visit_id
    const patient = visits.find(visit => visit.id === visitId) ?? patientCache[visitId]

    setHover({ visitId, x, y, patient })
    if (patient) return

    try {
      const detail = await api<Detail>('/api/v1/visits/' + visitId)

      setPatientCache(current => ({ ...current, [visitId]: detail }))
      setHover(current => current?.visitId === visitId ? { ...current, patient: detail } : current)
    } catch {
      setHover(current => current?.visitId === visitId ? { ...current, failed: true } : current)
    }
  }

  const bedResources = beds.filter(resource => resource.resource_type === 'bed')
  const roomResources = beds.filter(resource => resource.resource_type === 'room')
  const available = bedResources.filter(b => b.status === 'available').length

  async function openBed(bed: Bed) {
    if (!bed.visit_id) return

    if (bed.visit_code) {
      router.push(`/${role}/luot-cap-cuu/${bed.visit_code}`)

      return
    }

    setOpening(bed.id)
    setError('')

    try {
      const known = visits.find(v => v.id === bed.visit_id)
      const visit = known ?? (await api<Detail>('/api/v1/visits/' + bed.visit_id))

      router.push('/' + role + '/luot-cap-cuu/' + visit.visit_code)
    } catch (error) {
      setError(error instanceof Error ? error.message : (en ? 'Unable to open case record' : 'Không mở được hồ sơ ca'))
    } finally {
      setOpening(null)
    }
  }

  async function changeStatus(bed: Bed, status: 'available' | 'cleaning') {
    if (!onStatusChange || updating || bed.status === status) return
    setUpdating(bed.id)

    try {
      await onStatusChange(bed, status)
    } finally {
      setUpdating(null)
    }
  }

  function resourceTile(resource: Bed) {
    const state = states[resource.status as keyof typeof states] ?? states.reserved

    const stateLabel = resource.status === 'occupied'
      ? (en ? 'Occupied' : 'Có bệnh nhân')
      : getStatusLabel(resource.status, locale)

    const Icon = resource.status === 'available' || resource.status === 'occupied' ? BedDouble : state.icon
    const patient = visits.find(visit => visit.id === resource.visit_id)
    const kind = resource.resource_type === 'room' ? (en ? 'Room' : 'Phòng') : (en ? 'Bed' : 'Giường')
    const patientName = resource.patient_name ?? patient?.patient_name
    const label = `${kind} ${resource.bed_code} · ${stateLabel}${patientName ? ` · ${patientName}${resource.patient_code ? ` (${resource.patient_code})` : ''}${resource.esi ? ` · ESI ${resource.esi}` : ''}` : ''}`

    const content = (
      <>
        <Icon className={cn('size-5', state.iconTone)} />
        <span className={cn('text-center text-[11px] font-medium tabular-nums', state.tone)}>{resource.bed_code}</span>
        {resource.visit_id && !selection && <>
          <span className='line-clamp-2 w-full text-center text-[11px] font-semibold leading-tight text-sky-950 dark:text-sky-100'>{patientName ?? (en ? 'Loading patient' : 'Đang tải bệnh nhân')}</span>
          <EsiBadge value={resource.esi} className='max-w-full px-1.5 py-0.5 text-[10px]' />
          <ArrowUpRight className='absolute right-1.5 top-1.5 size-3 text-sky-600' aria-hidden='true' />
        </>}
      </>
    )

    const tile = cn(
      'relative flex h-28 w-full min-w-0 flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border border-transparent p-2 text-left transition-colors hover:border-primary',
      state.tile,
      resource.visit_id && !selection && 'gap-1 py-2',
      normalizedQuery && matches.some(bed => bed.id === resource.id) && 'ring-2 ring-primary ring-offset-1 ring-offset-card'
    )

    if (selection) {
      const selectable = resource.status === 'available' && !resource.visit_id

      return (
        <Button key={resource.id} type='button' variant='ghost' aria-label={`${kind} ${resource.bed_code} · ${stateLabel}`} aria-pressed={selection.selectedId === resource.id} disabled={!selectable || selection.disabled} onClick={() => selection.onSelect(resource)} className={cn(tile, 'h-[68px] disabled:opacity-50', selection.selectedId === resource.id && 'ring-2 ring-primary ring-offset-2 ring-offset-card')}>
          {content}
          {selection.selectedId === resource.id && <CircleCheck className='absolute top-1.5 right-1.5 size-3.5 text-primary' />}
        </Button>
      )
    }

    if (resource.visit_id) {
      return (
        <Button
          key={resource.id}
          variant='ghost'
          aria-label={`${label} · ${en ? 'open record' : 'mở hồ sơ'}`}
          onMouseEnter={event => void showPatient(resource, event.clientX, event.clientY)}
          onMouseMove={event => {
            const { clientX: x, clientY: y } = event

            setHover(current => current ? { ...current, x, y } : current)
          }}
          onMouseLeave={() => setHover(null)}
          onFocus={event => {
            const rect = event.currentTarget.getBoundingClientRect()

            void showPatient(resource, rect.left, rect.bottom)
          }}
          onBlur={() => setHover(null)}
          disabled={opening !== null}
          onClick={() => void openBed(resource)}
          className={cn(tile, 'whitespace-normal')}
        >
          {content}
        </Button>
      )
    }

    if (canManageBeds && onStatusChange && resource.status !== 'occupied') {
      return (
        <ContextMenu.Root key={resource.id}>
          <ContextMenu.Trigger
            role='group'
            tabIndex={0}
            aria-label={`${label} · ${en ? 'right-click or press Shift+F10 to change status' : 'nhấn chuột phải hoặc Shift+F10 để đổi trạng thái'}`}
            className={cn(tile, 'outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30')}
            onKeyDown={event => {
              if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
              event.preventDefault()
              const bounds = event.currentTarget.getBoundingClientRect()

              event.currentTarget.dispatchEvent(new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: bounds.left + bounds.width / 2,
                clientY: bounds.top + bounds.height / 2
              }))
            }}
          >
            {content}
          </ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner className='isolate z-50'>
              <ContextMenu.Popup
                finalFocus={interaction => interaction === 'keyboard'}
                className='bg-popover text-popover-foreground ring-foreground/10 z-50 min-w-40 rounded-lg p-1 shadow-md ring-1 outline-none'
              >
                <ContextMenu.Group>
                  <ContextMenu.GroupLabel className='text-muted-foreground px-2 py-1.5 text-xs font-medium'>
                    {kind} {resource.bed_code}
                  </ContextMenu.GroupLabel>
                  {(['available', 'cleaning'] as const).map(status => {
                    const StatusIcon = status === 'available' ? BedDouble : BrushCleaning

                    return (
                      <ContextMenu.Item
                        key={status}
                        disabled={updating !== null || resource.status === status}
                        onClick={() => void changeStatus(resource, status)}
                        className='focus:bg-accent focus:text-accent-foreground flex cursor-default items-center gap-2 rounded-md px-2 py-2 text-sm outline-none data-disabled:opacity-50'
                      >
                        <StatusIcon className='size-4' />
                        {status === 'available' ? (en ? 'Mark available' : 'Đánh dấu trống') : (en ? 'Mark cleaning' : 'Chuyển sang vệ sinh')}
                      </ContextMenu.Item>
                    )
                  })}
                </ContextMenu.Group>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      )
    }

    return <div key={resource.id} role='group' aria-label={label} className={tile}>{content}</div>
  }

  return (
    <Card className='min-w-0 gap-0 overflow-hidden rounded-[14px] border-0 bg-card p-0 shadow-none ring-0'>
      {hover && createPortal(
        <div
          role='tooltip'
          className='pointer-events-none fixed z-[100] w-72 max-w-[calc(100vw-16px)] overflow-hidden rounded-2xl border border-border/50 bg-popover text-sm text-popover-foreground shadow-xl'
          style={{ left: Math.max(8, Math.min(hover.x + 12, window.innerWidth - 296)), top: Math.max(8, Math.min(hover.y + 16, window.innerHeight - 200)) }}
        >
          {hover.patient ? <>
            <div className='flex items-start justify-between gap-3 px-3.5 py-3'>
              <div className='min-w-0'>
                <p className='text-sm font-semibold leading-snug'>{hover.patient.patient_name}</p>
                <p className='mt-1 text-[11px] font-medium tabular-nums text-muted-foreground'>{hover.patient.patient_code || (en ? 'No patient ID' : 'Chưa có mã bệnh nhân')}</p>
              </div>
              <div className='shrink-0'><EsiBadge value={hover.patient.final_esi} /></div>
            </div>
            <div className='border-t border-border/40 bg-muted/20 px-3.5 py-3'>
              <p className='text-[10px] font-medium uppercase tracking-wide text-muted-foreground'>{en ? 'Chief Complaint' : 'Lý do nhập viện'}</p>
              <p className='mt-1 text-xs leading-relaxed break-words'>{hover.patient.chief_complaint || (en ? 'Not recorded' : 'Chưa ghi nhận')}</p>
            </div>
          </> : <p className='p-3.5 text-xs text-muted-foreground'>{hover.failed ? (en ? 'Unable to load patient info.' : 'Không tải được thông tin bệnh nhân.') : (en ? 'Loading patient info…' : 'Đang tải thông tin bệnh nhân…')}</p>}
        </div>, document.body
      )}
      <CardHeader className='gap-0 border-b px-3 py-2.5'>
        <CardTitle className='text-base tracking-tight'>{en ? 'Emergency Department Bed Map' : 'Sơ đồ giường Khoa Cấp cứu'}</CardTitle>
      </CardHeader>
      {!selection && <div className='space-y-2 border-b px-3 py-3'>
        <label htmlFor='bed-patient-search' className='sr-only'>{en ? 'Find patient in beds' : 'Tìm bệnh nhân trong giường'}</label>
        <div className='relative'>
          <Search className='pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
          <Input id='bed-patient-search' value={query} onChange={event => setQuery(event.target.value)} placeholder={en ? 'Search patient name, ID, visit code, or bed…' : 'Tìm tên, mã bệnh nhân, mã lượt hoặc số giường…'} className='pl-9' />
        </div>
        {normalizedQuery && <div role='status' className='space-y-1.5'>
          <p className='text-xs text-muted-foreground'>{matches.length ? (en ? `Found ${matches.length} patients` : `Tìm thấy ${matches.length} bệnh nhân`) : (en ? 'No matching patients in beds.' : 'Không tìm thấy bệnh nhân đang nằm giường phù hợp.')}</p>
          {matches.map(bed => <button key={bed.id} type='button' onClick={() => void openBed(bed)} className='flex w-full items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2 text-left text-sm transition-colors hover:border-primary/40 hover:bg-primary/5'>
            <span className='min-w-0'><span className='block truncate font-medium'>{bed.patient_name}</span><span className='block truncate text-xs text-muted-foreground'>{bed.patient_code} · {bed.resource_type === 'room' ? (en ? 'Room' : 'Phòng') : (en ? 'Bed' : 'Giường')} {bed.bed_code}</span></span>
            <EsiBadge value={bed.esi} className='shrink-0 text-[10px]' />
          </button>)}
        </div>}
      </div>}
      <CardContent className='space-y-2 px-3 py-2.5'>
        {error && <Message text={error} error />}
        {zoneConfig.map((zone, index) => {
          const zoneName = getBedZoneLabel(zone.code, locale)
          const zoneBeds = bedResources.filter(b => b.zone === zone.code)
          const free = zoneBeds.filter(b => b.status === 'available').length

          return (
            <div key={zone.code}>
              <section
                aria-label={`${en ? 'Zone' : 'Khu'} ${zoneName}`}
                className='rounded-xl border-0 bg-transparent py-2'
              >
              <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2.5'>
                  <span className={cn('size-2 rounded-full', zone.accent)} />
                  <h3 className='text-sm font-semibold'>{zoneName}</h3>
                  <span className='text-muted-foreground text-xs'>{zone.description}</span>
                </div>
                <Badge
                  variant='outline'
                  className={cn(
                    'font-semibold',
                    free === zoneBeds.length
                      ? 'border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : free <= 3
                        ? 'border-red-200 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
                        : 'border-muted-foreground/20 bg-muted/40 text-muted-foreground'
                  )}
                >
                  {free}/{zoneBeds.length} {en ? 'free' : 'trống'}
                </Badge>
              </div>
              <div className='grid grid-cols-2 gap-2 min-[400px]:grid-cols-4 lg:grid-cols-5'>
                {zoneBeds.map(resourceTile)}
              </div>
              </section>
              {index < zoneConfig.length - 1 && <div className='h-px bg-border/60' aria-hidden='true' />}
            </div>
          )
        })}
        {roomResources.length > 0 && (
          <section
            aria-label={en ? 'Treatment Rooms' : 'Phòng điều trị'}
            className='rounded-xl border-0 bg-transparent py-2'
          >
            <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
              <div className='flex items-center gap-2.5'>
                <span className='size-2 rounded-full bg-teal-500' />
                <h3 className='text-sm font-semibold'>{en ? 'Treatment Rooms' : 'Phòng điều trị'}</h3>
                <span className='text-muted-foreground text-xs'>P01–P{String(roomResources.length).padStart(2, '0')}</span>
              </div>
              <Badge variant='outline' className='font-semibold'>
                {roomResources.filter(room => room.status === 'available').length}/{roomResources.length} {en ? 'free' : 'trống'}
              </Badge>
            </div>
            <div className='grid grid-cols-2 gap-2 min-[400px]:grid-cols-4 lg:grid-cols-5'>
              {roomResources.map(resourceTile)}
            </div>
          </section>
        )}
      </CardContent>
      <CardDescription className='flex min-h-8 items-center justify-center px-4 py-2 text-center text-xs'>
        {en
          ? `${bedResources.length} beds · 3 zones · ${available} beds available`
          : `${bedResources.length} giường · 3 phân khu · ${available} giường sẵn sàng`}
      </CardDescription>
    </Card>
  )
}
