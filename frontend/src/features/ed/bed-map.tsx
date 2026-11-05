'use client'

import { useState } from 'react'

import { useRouter } from 'next/navigation'

import { ContextMenu } from '@base-ui/react/context-menu'

import { BedDouble, ArrowUpRight, CircleCheck, BrushCleaning, LockKeyhole, Users } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Bed, Detail, Role, Visit } from './types'
import { bedZoneLabels } from './types'
import { Message } from './ui'

const zones = [
  { code: 'Resus', name: bedZoneLabels.Resus, description: 'G01–G04', accent: 'bg-rose-500' },
  { code: 'Acute', name: bedZoneLabels.Acute, description: 'G05–G14', accent: 'bg-sky-500' },
  { code: 'Observation', name: bedZoneLabels.Observation, description: 'G15–G20', accent: 'bg-violet-500' }
] as const

const states = {
  available: {
    label: 'Trống',
    icon: CircleCheck,
    dot: 'bg-emerald-500',
    tone: 'text-emerald-700 dark:text-emerald-400',
    tile: 'bg-emerald-50/60 dark:bg-emerald-950/20',
    iconTone: 'text-muted-foreground'
  },
  occupied: {
    label: 'Có bệnh nhân',
    icon: Users,
    dot: 'bg-sky-500',
    tone: 'text-sky-800 dark:text-sky-300',
    tile: 'bg-sky-100/80 dark:bg-sky-950/45',
    iconTone: 'text-sky-700 dark:text-sky-300'
  },
  cleaning: {
    label: 'Vệ sinh',
    icon: BrushCleaning,
    dot: 'bg-amber-500',
    tone: 'text-amber-700 dark:text-amber-400',
    tile: 'bg-amber-50/70 dark:bg-amber-950/20',
    iconTone: 'text-amber-600'
  },
  reserved: {
    label: 'Dự phòng',
    icon: LockKeyhole,
    dot: 'bg-slate-400',
    tone: 'text-muted-foreground',
    tile: 'bg-slate-100/80 dark:bg-slate-900/40',
    iconTone: 'text-muted-foreground'
  }
} as const

export function BedMap({
  beds,
  role,
  visits,
  canManageBeds = false,
  onStatusChange
}: {
  beds: Bed[]
  role: Role
  visits: Visit[]
  canManageBeds?: boolean
  onStatusChange?: (bed: Bed, status: 'available' | 'cleaning') => Promise<void>
}) {
  const router = useRouter()
  const [opening, setOpening] = useState<string | null>(null)
  const [updating, setUpdating] = useState<string | null>(null)
  const [error, setError] = useState('')
  const bedResources = beds.filter(resource => resource.resource_type === 'bed')
  const roomResources = beds.filter(resource => resource.resource_type === 'room')
  const occupied = bedResources.filter(b => b.status === 'occupied').length
  const available = bedResources.filter(b => b.status === 'available').length
  const percentage = bedResources.length ? Math.round((occupied / bedResources.length) * 100) : 0

  async function openBed(bed: Bed) {
    if (!bed.visit_id) return
    setOpening(bed.id)
    setError('')

    try {
      const known = visits.find(v => v.id === bed.visit_id)
      const visit = known ?? (await api<Detail>('/api/v1/visits/' + bed.visit_id))

      router.push('/' + role + '/luot-cap-cuu/' + visit.visit_code)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không mở được hồ sơ ca')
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
    const Icon = resource.status === 'available' || resource.status === 'occupied' ? BedDouble : state.icon
    const patient = visits.find(visit => visit.id === resource.visit_id)
    const kind = resource.resource_type === 'room' ? 'Phòng' : 'Giường'
    const label = `${kind} ${resource.bed_code} · ${state.label}${patient ? ` · ${patient.patient_name}${patient.patient_code ? ` (${patient.patient_code})` : ''}` : ''}`

    const content = (
      <>
        <div className='flex w-full items-center justify-center text-center'>
          <span className='text-sm font-semibold tabular-nums'>{resource.bed_code}</span>
        </div>
        <Icon className={cn('my-3 size-6', state.iconTone)} />
        <span className={cn('text-center text-[11px] leading-tight font-medium', state.tone)}>
          {resource.status === 'occupied' ? 'Đang dùng' : state.label}
        </span>
        {resource.visit_id && <ArrowUpRight className='absolute right-2 bottom-2 size-3 text-sky-500' />}
      </>
    )

    const tile = cn(
      'relative flex min-h-28 w-full min-w-0 flex-col items-center justify-start gap-0 rounded-lg border border-transparent p-3 text-left transition-colors hover:border-primary',
      state.tile,
      resource.status === 'occupied' && 'border-dashed border-sky-400/80 dark:border-sky-500/70'
    )

    if (resource.visit_id) {
      return (
        <Button
          key={resource.id}
          variant='ghost'
          aria-label={`${label} · mở hồ sơ`}
          title={patient?.patient_name ?? 'Mở hồ sơ ca'}
          disabled={opening !== null}
          onClick={() => void openBed(resource)}
          className={cn(tile, 'h-auto whitespace-normal')}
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
            aria-label={`${label} · nhấn chuột phải hoặc Shift+F10 để đổi trạng thái`}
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
              <ContextMenu.Popup className='bg-popover text-popover-foreground ring-foreground/10 z-50 min-w-40 rounded-lg p-1 shadow-md ring-1 outline-none'>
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
                        {status === 'available' ? 'Đánh dấu trống' : 'Chuyển sang vệ sinh'}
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
    <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card shadow-none ring-0'>
      <CardHeader className='gap-0 border-b px-4 py-0'>
        <div className='grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]'>
          <div className='flex flex-col gap-0'>
            <div className='relative -top-2 flex items-start justify-center'>
              <CardTitle className='text-center text-base tracking-tight sm:text-lg'>Sơ đồ giường Khoa Cấp cứu</CardTitle>
            </div>
            <div className='w-full'>
              <div className='mb-1 flex items-center justify-between text-xs'>
                <span className='text-muted-foreground'>Đang sử dụng</span>
                <span className='font-semibold tabular-nums'>
                  {occupied}/{bedResources.length} · {percentage}%
                </span>
              </div>
              <Progress className='h-2' value={percentage} aria-label='Tỷ lệ giường đang sử dụng' />
            </div>
          </div>
          <div className='grid content-start gap-0 sm:min-w-36' aria-label='Chú giải trạng thái giường'>
            {Object.entries(states).map(([key, state]) => (
              <span key={key} className='flex items-center gap-1.5 text-[10px]'>
                <span className={cn('size-3 rounded-none', state.dot)} />
                <span className='text-muted-foreground'>{state.label}</span>
                <span className='font-medium tabular-nums'>{bedResources.filter(b => b.status === key).length}</span>
              </span>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className='space-y-4 pt-5'>
        {error && <Message text={error} error />}
        {zones.map((zone, index) => {
          const zoneBeds = bedResources.filter(b => b.zone === zone.code)
          const free = zoneBeds.filter(b => b.status === 'available').length

          return (
            <div key={zone.code}>
              <section
                aria-label={'Khu ' + zone.name}
                className='rounded-xl border-0 bg-transparent p-3 sm:p-4'
              >
              <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2.5'>
                  <span className={cn('size-2 rounded-full', zone.accent)} />
                  <h3 className='text-sm font-semibold'>{zone.name}</h3>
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
                  {free}/{zoneBeds.length} trống
                </Badge>
              </div>
              <div className='grid grid-cols-2 gap-2 min-[400px]:grid-cols-4 sm:gap-3 lg:grid-cols-10'>
                {zoneBeds.map(resourceTile)}
              </div>
              </section>
              {index < zones.length - 1 && <div className='h-px bg-border/60' aria-hidden='true' />}
            </div>
          )
        })}
        {roomResources.length > 0 && (
          <section
            aria-label='Phòng điều trị'
            className='rounded-xl border-0 bg-transparent p-3 sm:p-4'
          >
            <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
              <div className='flex items-center gap-2.5'>
                <span className='size-2 rounded-full bg-teal-500' />
                <h3 className='text-sm font-semibold'>Phòng điều trị</h3>
                <span className='text-muted-foreground text-xs'>P01–P{String(roomResources.length).padStart(2, '0')}</span>
              </div>
              <Badge variant='outline' className='font-semibold'>
                {roomResources.filter(room => room.status === 'available').length}/{roomResources.length} trống
              </Badge>
            </div>
            <div className='grid grid-cols-2 gap-2 min-[400px]:grid-cols-4 sm:gap-3 lg:grid-cols-10'>
              {roomResources.map(resourceTile)}
            </div>
          </section>
        )}
      </CardContent>
      <CardDescription className='flex min-h-8 items-center justify-center px-4 py-2 text-center text-[10px]'>
        {bedResources.length} giường · 3 phân khu · {available} giường sẵn sàng
      </CardDescription>
    </Card>
  )
}
