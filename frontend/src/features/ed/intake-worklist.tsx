'use client'

import { useEffect, useState } from 'react'

import Link from 'next/link'

import { ArrowUpRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Role, Visit } from './types'
import { dateTime, dispositions, statusLabels } from './types'
import { EsiBadge, Message } from './ui'
import { intakeStages, type IntakeStage } from './intake-stages'

const pageSize = 20

const statusTone: Record<string, string> = {
  intake: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  awaiting_review: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  in_treatment: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  completed: 'bg-muted text-muted-foreground'
}

export function IntakeWorklist({ role, stage, canCreate = true }: { role: Role; stage?: IntakeStage; canCreate?: boolean }) {
  const [visits, setVisits] = useState<Visit[]>([])
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')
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

  return (
    <div className='space-y-5'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight'>{stage?.label ?? 'Tiếp nhận bệnh nhân'}</h1>
          <p className='text-muted-foreground mt-1 text-sm'>
            {stage?.description ?? 'Theo dõi mọi lượt cấp cứu theo từng giai đoạn, từ tiếp nhận đến khi rời khoa.'}
          </p>
        </div>
        {canCreate && <Button nativeButton={false} render={<Link href={`${basePath}/moi`} />}>
          <Plus className='size-4' /> Tiếp nhận mới
        </Button>}
      </div>

      {!stage && (
        <nav aria-label='Các giai đoạn tiếp nhận' className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
          {intakeStages.map(item => (
            <Link
              key={item.slug}
              href={`${basePath}/${item.slug}`}
              className='group rounded-xl border border-border/80 bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-primary'
            >
              <div className='flex items-start justify-between gap-2'>
                <span className='text-sm font-medium'>{item.label}</span>
                <ArrowUpRight className='text-muted-foreground size-4 transition-colors group-hover:text-primary' aria-hidden='true' />
              </div>
              <p className='mt-2 text-xl font-semibold tabular-nums'>{counts?.[item.status] ?? '—'}</p>
              <p className='text-muted-foreground mt-0.5 text-xs'>{item.description}</p>
            </Link>
          ))}
        </nav>
      )}

      {!loading && error && <Message text={error} error />}
      <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
        <div className='flex flex-wrap items-start justify-between gap-3 border-b bg-muted/10 px-4 py-3.5 sm:px-5'>
          <div>
            <CardTitle className='text-base tracking-tight'>{stage ? `Danh sách ${stage.label.toLowerCase()}` : 'Tất cả lượt cấp cứu'}</CardTitle>
            <CardDescription className='mt-1'>{canCreate ? 'Mở hồ sơ để xem chi tiết và tiếp tục xử lý.' : 'Mở hồ sơ để xem chi tiết.'}</CardDescription>
          </div>
          <span className='rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs'>
            {currentTotal === null || currentTotal === undefined ? 'Đang tải…' : `${currentTotal} lượt`}
          </span>
        </div>
        {loading ? (
          <div className='space-y-3 p-5' role='status' aria-label='Đang tải lượt cấp cứu'>
            {[1, 2, 3].map(item => <Skeleton key={item} className='h-12 w-full' />)}
          </div>
        ) : visits.length === 0 ? (
          <p className='text-muted-foreground px-5 py-12 text-center text-sm'>
            {error ? 'Chưa thể hiển thị danh sách.' : page > 0 ? 'Không còn lượt ở trang này.' : 'Chưa có lượt cấp cứu trong mục này.'}
          </p>
        ) : (
          <Table className='min-w-200 [&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'>
            <TableHeader className='bg-muted/25'>
              <TableRow>
                <TableHead className='text-sm font-semibold text-foreground'>Bệnh nhân / Mã BN</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Lý do đến</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Giai đoạn</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Đến lúc</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>ESI</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Giường / kết quả</TableHead>
                <TableHead className='text-right text-sm font-semibold text-foreground'>Hồ sơ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visits.slice(0, pageSize).map(visit => (
                <TableRow key={visit.id} className='transition-colors hover:bg-muted/20'>
                  <TableCell>
                    <Link className='text-primary font-semibold hover:underline' href={`/${role}/luot-cap-cuu/${visit.visit_code}`}>
                      {visit.patient_name}
                    </Link>
                    <p className='text-muted-foreground mt-0.5 text-xs'>
                      {visit.patient_code || visit.visit_code}
                    </p>
                  </TableCell>
                  <TableCell className='max-w-56 truncate' title={visit.chief_complaint}>{visit.chief_complaint}</TableCell>
                  <TableCell>
                    <Badge className={cn('border-0', statusTone[visit.status])}>
                      {statusLabels[visit.status] ?? visit.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{dateTime(visit.arrival_at)}</TableCell>
                  <TableCell><EsiBadge value={visit.final_esi} /></TableCell>
                  <TableCell>
                    {visit.status === 'completed'
                      ? dispositions[visit.disposition ?? ''] ?? 'Đã hoàn tất'
                      : visit.bed_code ?? 'Chưa gán'}
                  </TableCell>
                  <TableCell className='text-right'>
                    <Link className='text-primary text-sm font-medium hover:underline' href={`/${role}/luot-cap-cuu/${visit.visit_code}`}>
                      Xem hồ sơ
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <div className='flex items-center justify-end gap-1.5 border-t px-4 py-3 sm:px-5'>
          <Button variant='outline' size='icon' className='h-9 w-16 rounded-2xl border-border/70' disabled={loading || page === 0} onClick={() => setPage(value => value - 1)} aria-label='Trang trước'>
            <ChevronLeft className='size-5' />
          </Button>
          <Button variant='outline' size='icon' aria-current='page' className='h-9 w-12 rounded-2xl border-foreground bg-foreground text-sm text-background hover:bg-foreground/90 hover:text-background'>
            {page + 1}
          </Button>
          {hasMore && (
            <Button variant='outline' size='icon' className='h-9 w-12 rounded-2xl border-border/70 text-sm' disabled={loading} onClick={() => setPage(value => value + 1)} aria-label={`Trang ${page + 2}`}>
              {page + 2}
            </Button>
          )}
          <Button variant='outline' size='icon' className='h-9 w-16 rounded-2xl border-border/70' disabled={loading || !hasMore} onClick={() => setPage(value => value + 1)} aria-label='Trang tiếp'>
            <ChevronRight className='size-5' />
          </Button>
        </div>
      </Card>
    </div>
  )
}
