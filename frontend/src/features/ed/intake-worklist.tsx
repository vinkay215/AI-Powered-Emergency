'use client'

import { useEffect, useState } from 'react'

import Link from 'next/link'

import { Activity, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Plus, Search, UserPlus, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { getDispositionLabel, getIntakeStageContent, getStatusLabel, useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { Role, Visit } from './types'
import { bedBadgeTone, dateTime, relativeDateTime, visitStatusTone } from './types'
import { EsiBadge, Message } from './ui'
import { AnimatedNumber } from './dashboard-motion'
import { intakeStages, type IntakeStage } from './intake-stages'

const stageCardIcon: Record<IntakeStage['status'], typeof Activity> = {
  intake: UserPlus,
  awaiting_review: ClipboardCheck,
  in_treatment: Activity,
  completed: CheckCircle2
}

const pageSize = 20

const dispositionTone: Record<string, string> = {
  discharged_home: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  admitted: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  transferred: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
  left_ama: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  deceased: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
}

export function IntakeWorklist({ role, stage, canCreate = true }: { role: Role; stage?: IntakeStage; canCreate?: boolean }) {
  const locale = useLocale()
  const en = locale === 'en'
  const [visits, setVisits] = useState<Visit[]>([])
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [esiFilter, setEsiFilter] = useState('all')
  const basePath = `/${role}/tiep-nhan`
  const stageStatus = stage?.status
  const requestKey = `${stageStatus ?? 'all'}:${page}:${revision}`
  const loading = loadedKey !== requestKey
  const total = counts ? Object.values(counts).reduce((sum, count) => sum + count, 0) : null
  const currentTotal = stage ? counts?.[stage.status] : total
  const hasMore = visits.length > pageSize

  useEffect(() => {
    const refresh = () => setRevision(value => value + 1)

    window.addEventListener('app:refresh', refresh)

    return () => window.removeEventListener('app:refresh', refresh)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ limit: String(pageSize + 1), offset: String(page * pageSize) })

    if (stageStatus) params.set('status', stageStatus)

    Promise.all([
      api<Visit[]>(`/api/v1/visits?${params}`, { signal: controller.signal }),
      api<Record<string, number>>('/api/v1/visits/status-counts', { signal: controller.signal })
    ])
      .then(([rows, nextCounts]) => {
        setVisits(rows)
        setCounts(nextCounts)
        setError('')
        setLoadedKey(requestKey)
      })
      .catch(cause => {
        if (controller.signal.aborted) return

        setVisits([])
        setError(cause instanceof Error ? cause.message : 'Không thể tải danh sách tiếp nhận')
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [page, requestKey, stageStatus])

  const activeStageMeta = stage ? getIntakeStageContent(stage.slug, locale) : null

  const normalizedQuery = searchQuery
    .trim()
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')

  const esiOptions = [
    { value: 'all', label: en ? 'All ESI' : 'Tất cả ESI', dot: 'bg-muted-foreground/40' },
    { value: '1', label: 'ESI 1', dot: 'bg-rose-500' },
    { value: '2', label: 'ESI 2', dot: 'bg-orange-500' },
    { value: '3', label: 'ESI 3', dot: 'bg-amber-500' },
    { value: '4', label: 'ESI 4', dot: 'bg-emerald-500' },
    { value: '5', label: 'ESI 5', dot: 'bg-sky-500' },
    { value: 'unassessed', label: en ? 'Unassessed' : 'Chưa phân loại', dot: 'bg-zinc-300 dark:bg-zinc-600' }
  ] as const

  const esiSelectItems = esiOptions.map(option => ({ value: option.value, label: option.label }))

  const visibleVisits = visits.slice(0, pageSize).filter(visit => {
    const esi = visit.final_esi ?? visit.ai_esi

    if (esiFilter === 'unassessed' && esi != null) return false
    if (esiFilter !== 'all' && esiFilter !== 'unassessed' && String(esi ?? '') !== esiFilter) return false

    if (!normalizedQuery) return true

    const haystack = [
      visit.patient_name,
      visit.patient_code,
      visit.visit_code,
      visit.chief_complaint,
      visit.bed_code,
      esi ? `esi ${esi}` : (en ? 'unassessed' : 'chua phan loai'),
      getStatusLabel(visit.status, locale),
      visit.disposition ? getDispositionLabel(visit.disposition, locale) : ''
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('vi-VN')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('đ', 'd')

    return haystack.includes(normalizedQuery)
  })

  return (
    <div className='flex flex-col gap-3 lg:h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] lg:min-h-[420px] lg:overflow-hidden'>
      {canCreate && (
        <div className='flex shrink-0 justify-end'>
          <Button nativeButton={false} render={<Link href={`${basePath}/moi`} />}>
            <Plus className='size-4' /> {en ? 'New Intake' : 'Tiếp nhận mới'}
          </Button>
        </div>
      )}

      <nav aria-label={en ? 'Intake stages' : 'Các giai đoạn tiếp nhận'} className='grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        {intakeStages.map(item => {
          const isActive = stage?.slug === item.slug
          const Icon = stageCardIcon[item.status]
          const stageCopy = getIntakeStageContent(item.slug, locale)
          const count = counts?.[item.status]

          return (
            <Link
              key={item.slug}
              href={`${basePath}/${item.slug}`}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group flex flex-col gap-0 rounded-2xl border bg-card px-3 py-2.5 text-card-foreground shadow-none transition-colors hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-primary',
                isActive ? 'border-primary/50' : 'border-transparent hover:border-border/80'
              )}
            >
              <div className='flex items-center gap-2'>
                <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-linear-to-b from-white to-zinc-100 text-zinc-800 shadow-[0_2px_4px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_2px_rgba(0,0,0,0.06)] dark:border-zinc-600 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100'>
                  <Icon className='size-4' />
                </span>
                <span className='text-sm font-medium text-muted-foreground'>{stageCopy?.label ?? item.label}</span>
              </div>
              <div className='mt-1.5 flex items-baseline gap-1.5'>
                <span className='text-2xl font-semibold tracking-tight text-foreground tabular-nums'>
                  {count !== undefined ? <AnimatedNumber value={count} /> : '—'}
                </span>
                <span className='inline-flex shrink-0 items-center text-xs font-medium text-muted-foreground'>
                  {total !== null ? (en ? `/${total} visits` : `/${total} lượt`) : (en ? 'visits' : 'lượt')}
                </span>
              </div>
              <div className='mt-1.5 flex items-center justify-between gap-2 text-xs'>
                <span className='shrink-0 font-medium text-primary'>
                  {isActive ? (en ? 'Viewing' : 'Đang xem') : (stageCopy?.tag ?? '')}
                </span>
                <span className='truncate text-right text-muted-foreground' title={stageCopy?.description ?? item.description}>
                  {stageCopy?.description ?? item.description}
                </span>
              </div>
            </Link>
          )
        })}
      </nav>

      {!loading && error && <div className='shrink-0'><Message text={error} error /></div>}
      <Card className='flex min-h-0 flex-1 flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
        <div className='flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/10 px-4 py-3 sm:px-5'>
          <div className='flex items-center gap-2.5'>
            <CardTitle className='text-base tracking-tight'>
              {stage
                ? (en ? `${activeStageMeta?.label ?? stage.label} List` : `Danh sách ${stage.label.toLowerCase()}`)
                : (en ? 'All Emergency Visits' : 'Tất cả lượt cấp cứu')}
            </CardTitle>
            <span className='rounded-full border border-border/60 bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs'>
              {currentTotal === null || currentTotal === undefined
                ? (en ? 'Loading…' : 'Đang tải…')
                : `${currentTotal} ${en ? 'visits' : 'lượt'}`}
            </span>
          </div>
          <div className='flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center'>
            <Select
              value={esiFilter}
              items={esiSelectItems}
              onValueChange={value => setEsiFilter(value ?? 'all')}
            >
              <SelectTrigger
                aria-label={en ? 'Filter by ESI level' : 'Lọc theo mức ESI'}
                className='h-9 w-full rounded-xl bg-background text-sm sm:w-40'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align='start' side='bottom' sideOffset={6} alignItemWithTrigger={false} className='rounded-xl p-1'>
                {esiOptions.map(option => (
                  <SelectItem key={option.value} value={option.value} className='rounded-lg py-2'>
                    <span className={cn('size-2 shrink-0 rounded-full', option.dot)} aria-hidden='true' />
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className='relative w-full sm:w-72'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' aria-hidden='true' />
              <Input
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                placeholder={en ? 'Search name, ID, complaint, bed...' : 'Tìm tên, mã BN, lý do, giường...'}
                aria-label={en ? 'Search emergency visits' : 'Tìm kiếm lượt cấp cứu'}
                className='h-9 rounded-xl bg-background pr-8 pl-9 text-sm'
              />
              {searchQuery && (
                <button
                  type='button'
                  onClick={() => setSearchQuery('')}
                  aria-label={en ? 'Clear search' : 'Xóa tìm kiếm'}
                  className='absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                >
                  <X className='size-3.5' />
                </button>
              )}
            </div>
          </div>
        </div>
        {loading ? (
          <div className='min-h-0 flex-1 space-y-3 overflow-y-auto p-5' role='status' aria-label={en ? 'Loading visits' : 'Đang tải lượt cấp cứu'}>
            {[1, 2, 3].map(item => <Skeleton key={item} className='h-12 w-full' />)}
          </div>
        ) : visibleVisits.length === 0 ? (
          <div className='flex min-h-0 flex-1 items-center justify-center px-5 py-12'>
            <p className='text-muted-foreground text-center text-sm'>
              {error
                ? (en ? 'Unable to display list.' : 'Chưa thể hiển thị danh sách.')
                : normalizedQuery || esiFilter !== 'all'
                  ? (en ? 'No matching emergency visits.' : 'Không tìm thấy lượt cấp cứu phù hợp.')
                  : page > 0
                    ? (en ? 'No more visits on this page.' : 'Không còn lượt ở trang này.')
                    : (en ? 'No visits in this stage yet.' : 'Chưa có lượt cấp cứu trong mục này.')}
            </p>
          </div>
        ) : (
          <Table
            containerClassName='min-h-0 flex-1 overflow-auto overscroll-contain'
            className='min-w-200 [&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'
          >
            <TableHeader className='sticky top-0 z-10 bg-card [&_tr]:border-b-0 [&_tr]:bg-muted/25 [&_tr:hover]:bg-muted/25 [&_th]:shadow-[inset_0_-1px_0_var(--border)]'>
              <TableRow>
                <TableHead className='w-14 whitespace-nowrap text-sm font-semibold text-foreground'>{en ? '#' : 'STT'}</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Patient / ID' : 'Bệnh nhân / Mã BN'}</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Chief Complaint' : 'Lý do đến'}</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Stage' : 'Giai đoạn'}</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Arrived' : 'Đến lúc'}</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>ESI</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Bed / Outcome' : 'Giường / kết quả'}</TableHead>
                <TableHead className='text-right text-sm font-semibold text-foreground'>{en ? 'Record' : 'Hồ sơ'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleVisits.map((visit, index) => (
                <TableRow key={visit.id}>
                  <TableCell className='w-14 whitespace-nowrap text-sm text-muted-foreground tabular-nums'>
                    {page * pageSize + index + 1}
                  </TableCell>
                  <TableCell>
                    <Link className='text-primary font-semibold hover:underline' href={`/${role}/luot-cap-cuu/${visit.visit_code}`}>
                      {visit.patient_name}
                    </Link>
                    <p className='text-muted-foreground mt-0.5 text-xs'>
                      {visit.patient_code || visit.visit_code}
                    </p>
                  </TableCell>
                  <TableCell className='max-w-64 whitespace-normal' title={visit.chief_complaint}>
                    <p className='line-clamp-2 leading-snug'>{visit.chief_complaint}</p>
                  </TableCell>
                  <TableCell>
                    <Badge className={cn('border-0', visitStatusTone[visit.status])}>
                      {getStatusLabel(visit.status, locale)}
                    </Badge>
                  </TableCell>
                  <TableCell title={dateTime(visit.arrival_at, locale)}>{relativeDateTime(visit.arrival_at, locale)}</TableCell>
                  <TableCell>
                    <EsiBadge value={visit.final_esi ?? visit.ai_esi} />
                    {visit.final_esi != null ? (
                      <p className='text-muted-foreground mt-1 text-xs'>{en ? 'Doctor confirmed' : 'Bác sĩ xác nhận'}</p>
                    ) : visit.ai_esi != null ? (
                      <p className='mt-1 text-xs font-medium text-violet-600 dark:text-violet-400'>{en ? 'AI suggested' : 'Gợi ý từ AI'}</p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {visit.status === 'completed' ? (
                      <Badge className={cn('border-0', dispositionTone[visit.disposition ?? ''] ?? 'bg-muted text-muted-foreground')}>
                        {getDispositionLabel(visit.disposition ?? '', locale)}
                      </Badge>
                    ) : visit.bed_code ? (
                      <Badge className={bedBadgeTone}>
                        {visit.bed_code}
                      </Badge>
                    ) : (
                      <span className='text-muted-foreground text-sm'>{en ? 'Unassigned' : 'Chưa gán'}</span>
                    )}
                  </TableCell>
                  <TableCell className='text-right'>
                    <Link className='text-primary text-sm font-medium hover:underline' href={`/${role}/luot-cap-cuu/${visit.visit_code}`}>
                      {en ? 'View record' : 'Xem hồ sơ'}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className='flex shrink-0 items-center justify-end gap-1.5 border-t border-border/60 bg-card px-4 py-2.5 sm:px-5'>
          <Button variant='outline' size='icon' className='h-9 w-16 rounded-2xl border-border/70' disabled={loading || page === 0} onClick={() => setPage(value => value - 1)} aria-label={en ? 'Previous page' : 'Trang trước'}>
            <ChevronLeft className='size-5' />
          </Button>
          <Button variant='outline' size='icon' aria-current='page' className='h-9 w-12 rounded-2xl border-foreground bg-foreground text-sm text-background hover:bg-foreground/90 hover:text-background'>
            {page + 1}
          </Button>
          {hasMore && (
            <Button variant='outline' size='icon' className='h-9 w-12 rounded-2xl border-border/70 text-sm' disabled={loading} onClick={() => setPage(value => value + 1)} aria-label={en ? `Page ${page + 2}` : `Trang ${page + 2}`}>
              {page + 2}
            </Button>
          )}
          <Button variant='outline' size='icon' className='h-9 w-16 rounded-2xl border-border/70' disabled={loading || !hasMore} onClick={() => setPage(value => value + 1)} aria-label={en ? 'Next page' : 'Trang tiếp'}>
            <ChevronRight className='size-5' />
          </Button>
        </div>
      </Card>
    </div>
  )
}
