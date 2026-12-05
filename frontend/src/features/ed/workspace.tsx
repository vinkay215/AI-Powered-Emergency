'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

import { Activity, BedDouble, Clock, Users, ChevronLeft, ChevronRight, Fingerprint, FlaskConical, ShieldAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Ripple } from '@/components/ui/ripple'
import { api } from '@/lib/api'
import type { SessionUser } from '@/lib/session'
import { Intake } from './intake'
import { PatientDetail } from './patient-detail'
import { StaffPanel } from './staff'
import { BedMap } from './bed-map'
import { ModelManager } from './model-manager'
import type { Metrics, Visit, Bed, QueueItem, Patient, Detail, View, Audit, Notice, Role } from './types'
import { statusLabels, dateTime } from './types'
import { Panel, EsiBadge, Empty, Message } from './ui'
import { cn } from '@/lib/utils'
import { AnimatedNumber, MotionReplayContext, useDashboardMotion } from './dashboard-motion'

const auditActionLabels: Record<string, string> = {
  LOGIN: 'Đăng nhập',
  LOGOUT: 'Đăng xuất',
  CREATE_PATIENT: 'Tạo bệnh nhân',
  READ_PATIENT: 'Xem hồ sơ bệnh nhân',
  READ_PATIENT_LIST: 'Xem danh sách bệnh nhân',
  CREATE_VISIT: 'Tạo lượt cấp cứu',
  READ_VISIT: 'Xem lượt cấp cứu',
  COMPLETE_VISIT: 'Hoàn tất lượt cấp cứu',
  CREATE_ASSESSMENT: 'Tạo đánh giá lâm sàng',
  READ_ASSESSMENTS: 'Xem đánh giá lâm sàng',
  CLINICAL_REVIEW: 'Xác nhận phân loại ESI',
  AI_PREDICTION: 'Dự đoán ESI bằng AI',
  CREATE_CRITICAL_ALERT: 'Tạo cảnh báo nguy cấp',
  RESOLVE_CRITICAL_ALERT: 'Xử lý cảnh báo nguy cấp',
  READ_NOTIFICATION: 'Đọc cảnh báo',
  ASSIGN_BED: 'Gán giường',
  RELEASE_BED: 'Giải phóng giường',
  TRANSFER_BED: 'Chuyển giường',
  BED_STATUS: 'Cập nhật trạng thái giường',
  QUEUE_ENTER: 'Đưa vào hàng đợi',
  QUEUE_EXIT: 'Đưa ra khỏi hàng đợi',
  QUEUE_REORDER: 'Sắp xếp lại hàng đợi',
  CREATE_USER: 'Tạo tài khoản nhân sự',
  UPDATE_USER: 'Cập nhật tài khoản nhân sự',
  READ_STAFF_PROFILE: 'Xem hồ sơ nhân sự',
  CHANGE_PASSWORD: 'Đổi mật khẩu',
  ADMIN_RESET_PASSWORD: 'Admin cấp lại mật khẩu',
  RESET_PASSWORD_EMAIL: 'Yêu cầu đặt lại mật khẩu',
  AI_MODEL_SWITCH: 'Chuyển đổi mô hình AI'
}

function auditActionLabel(action: string) {
  return auditActionLabels[action] ?? action.replaceAll('_', ' ').toLocaleLowerCase('vi-VN')
}

function auditPayloadLabel(payload: Record<string, unknown>) {
  return Object.keys(payload).length ? JSON.stringify(payload) : 'Không có dữ liệu bổ sung'
}

const bedStatusOptions = [
  { value: 'available', label: 'Trống', color: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
  { value: 'cleaning', label: 'Vệ sinh', color: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  { value: 'reserved', label: 'Dự phòng', color: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-400' }
] as const

const bedStatusSelectItems = bedStatusOptions.map(({ value, label }) => ({ value, label }))


export function Workspace({
  role,
  view = 'dashboard',
  user,
  initialCode,
  accessNotice
}: {
  role: Role
  view?: View
  user: SessionUser
  initialCode?: string
  accessNotice?: string
}) {
  const searchParams = useSearchParams()

  const forbiddenNotice =
    accessNotice ??
    (searchParams.get('reason') === 'forbidden' ? 'Bạn không có quyền truy cập chức năng vừa yêu cầu.' : undefined)

  const motionScope = useRef<HTMLDivElement>(null)
  const [motionReplay, setMotionReplay] = useState(0)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [visits, setVisits] = useState<Visit[]>([])
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [beds, setBeds] = useState<Bed[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [detail, setDetail] = useState<Detail | null>(null)
  const [audit, setAudit] = useState<Audit[]>([])
  const [notices, setNotices] = useState<Notice[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [page, setPage] = useState(0)

  const [auditDraft, setAuditDraft] = useState({
    actor: '',
    action: '',
    entity_id: '',
    correlation_id: '',
    from_at: '',
    to_at: ''
  })

  const [auditFilters, setAuditFilters] = useState(auditDraft)

  const fetchData = useCallback(async () => {
    const auditQuery = new URLSearchParams({ limit: '50', offset: String(page * 50) })

    for (const [key, value] of Object.entries(auditFilters)) {
      if (value) auditQuery.set(key, key.endsWith('_at') ? new Date(value).toISOString() : value)
    }

    const [metricData, bedData, visitData, queueData] = await Promise.all([
      api<Metrics>('/api/v1/dashboard/metrics'),
      api<Bed[]>('/api/v1/beds'),
      api<Visit[]>(`/api/v1/visits?limit=50&offset=${page * 50}`),
      api<QueueItem[]>('/api/v1/queue')
    ])

    const [patientData, detailData, auditData, noticeData] = await Promise.all([
      view === 'intake' ? api<Patient[]>('/api/v1/patients?limit=200') : Promise.resolve([]),
      initialCode ? api<Detail>(`/api/v1/visits/by-code/${encodeURIComponent(initialCode)}`) : Promise.resolve(null),
      view === 'audit' ? api<Audit[]>(`/api/v1/audit-events?${auditQuery}`) : Promise.resolve([]),
      view === 'alerts' || view === 'dashboard' ? api<Notice[]>('/api/v1/notifications') : Promise.resolve([])
    ])

    return { metricData, bedData, visitData, queueData, patientData, detailData, auditData, noticeData }
  }, [auditFilters, initialCode, page, view])

  const applyData = useCallback((data: Awaited<ReturnType<typeof fetchData>>) => {
    setError('')
    setMetrics(data.metricData)
    setBeds(data.bedData)
    setVisits(data.visitData)
    setQueue(data.queueData)
    setPatients(data.patientData)
    setDetail(data.detailData)
    setAudit(data.auditData)
    setNotices(data.noticeData)
    setBusy(false)

    if (data.detailData && initialCode) {
      window.dispatchEvent(
        new CustomEvent('ed:patient-info', {
          detail: {
            code: initialCode,
            patientCode: data.detailData.patient_code,
            name: data.detailData.patient_name
          }
        })
      )

    }
  }, [initialCode])

  const refresh = useCallback(async (replayMotion = false) => {
    setBusy(true)

    try {
      applyData(await fetchData())
      if (replayMotion) setMotionReplay(value => value + 1)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể tải dữ liệu')
    } finally {
      setBusy(false)
    }
  }, [fetchData, applyData])

  useEffect(() => {
    let active = true

    fetchData()
      .then(data => {
        if (active) applyData(data)
      })
      .catch(error => {
        if (active) {
          setError(error instanceof Error ? error.message : 'Không thể tải dữ liệu')
          setBusy(false)
        }
      })

    return () => {
      active = false
    }
  }, [fetchData, applyData])

  async function updateBed(bed: Bed, status: string) {
    setError('')
    setBeds(current => current.map(item => item.id === bed.id ? { ...item, status } : item))

    try {
      await api(`/api/v1/beds/${bed.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      applyData(await fetchData())
      toast.success('Đã cập nhật trạng thái giường')
    } catch (error) {
      setBeds(current => current.map(item => item.id === bed.id ? bed : item))
      setError(error instanceof Error ? error.message : 'Không thể cập nhật giường')
    }
  }

  const statCardsConfig = [
    {
      label: 'Đang trong ED',
      value: metrics?.active_visits ?? 0,
      unit: 'ca',
      cardBg: 'bg-gradient-to-br from-teal-50 via-white to-teal-100/70 dark:from-teal-950/40 dark:via-card dark:to-teal-900/30',
      badgeBg: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300',
      subtitle: 'Bệnh nhân đang lưu viện',
      statusTag: 'Thời gian thực'
    },
    {
      label: 'Đang chờ',
      value: metrics?.waiting_queue ?? 0,
      unit: 'ca',
      cardBg: 'bg-gradient-to-br from-orange-50 via-white to-amber-100/70 dark:from-orange-950/40 dark:via-card dark:to-amber-900/30',
      badgeBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
      subtitle: 'Hàng đợi chờ phân loại',
      statusTag: metrics?.waiting_queue ? 'Cần xử lý' : 'Đang trống'
    },
    {
      label: 'Giường trống',
      value: metrics?.available_beds ?? 0,
      unit: 'giường',
      cardBg: 'bg-gradient-to-br from-violet-50 via-white to-purple-100/70 dark:from-violet-950/40 dark:via-card dark:to-purple-900/30',
      badgeBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
      subtitle: 'Sẵn sàng tiếp nhận',
      statusTag: `${metrics?.available_beds ?? 0}/${beds.length || 20} khả dụng`
    },
    {
      label: 'Chờ trung bình',
      value: metrics?.average_waiting_minutes ?? 0,
      unit: 'phút',
      cardBg: 'bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 dark:from-indigo-950/40 dark:via-card dark:to-blue-900/30',
      badgeBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300',
      subtitle: 'Thời gian chờ từ lúc tiếp nhận',
      statusTag: 'Mục tiêu < 15p'
    }
  ]

  const canManageBeds = user.permissions.includes('bed.manage')
  const editableBeds = beds.filter(b => !b.visit_id)

  useEffect(() => {
    const refreshFromHeader = () => void refresh(true)

    window.addEventListener('app:refresh', refreshFromHeader)

    return () => window.removeEventListener('app:refresh', refreshFromHeader)
  }, [refresh])

  useDashboardMotion(motionScope, view, Boolean(metrics), motionReplay)

  if (busy && !metrics) {
    return (
      <div
        role='status'
        aria-live='polite'
        aria-label='Đang tải dữ liệu'
        className='flex min-h-56 items-center justify-center rounded-2xl border border-border/60 bg-card'
      >
        <Ripple className='size-16 text-primary/70' />
        <span className='sr-only'>Đang tải dữ liệu…</span>
      </div>
    )
  }

  return (
    <MotionReplayContext.Provider value={motionReplay}>
    <div ref={motionScope} className={view === 'dashboard' || view === 'beds' ? 'space-y-3' : 'space-y-6'}>
      {forbiddenNotice && <Message text={forbiddenNotice} error />}
      {error && <Message text={error} error />}
      {metrics?.ai.status === 'disabled' && (
        <Message text='AI nghiên cứu đã bị tắt theo chính sách triển khai. Phân loại và hàng đợi sử dụng quyết định của nhân viên lâm sàng được phân quyền.' />
      )}
      {view === 'dashboard' && metrics && (
        <>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {statCardsConfig.map(
              ({ label, value, unit, subtitle, statusTag }, index) => (
                <Card
                  key={label}
                  className='gap-0 rounded-2xl border-0 bg-card px-3 py-2.5 shadow-none ring-0'
                >
                  <div className='flex items-center gap-2'>
                    <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-linear-to-b from-white to-zinc-100 text-zinc-800 shadow-[0_2px_4px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_2px_rgba(0,0,0,0.06)] dark:border-zinc-600 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100'>
                      {index === 0 ? <Activity className='size-4' /> : index === 1 ? <Users className='size-4' /> : index === 2 ? <BedDouble className='size-4' /> : <Clock className='size-4' />}
                    </span>
                    <span className='text-sm font-medium text-muted-foreground'>
                      {label}
                    </span>
                  </div>
                  <div className='mt-1.5 flex items-baseline gap-1.5'>
                    <span className='text-2xl font-semibold tracking-tight text-foreground'>
                      <AnimatedNumber value={Number(value)} />
                    </span>
                    <span className='inline-flex shrink-0 items-center text-[10px] font-medium text-muted-foreground'>
                      {label === 'Giường trống' ? `/${beds.length || 20} giường` : unit}
                    </span>
                  </div>
                  <div className='mt-1 flex items-center justify-between gap-2 text-[10px]'>
                    <span className='shrink-0 font-medium text-primary'>{statusTag}</span>
                    <span className='truncate text-right text-muted-foreground'>{subtitle}</span>
                  </div>
                </Card>
              )
            )}
          </div>
          <div className='grid items-stretch gap-3 lg:grid-cols-3 lg:[&>[data-slot=card]]:h-full'>
            <EsiDistributionCard metrics={metrics} />
            <div className='flex min-w-0 flex-col gap-3 lg:h-full'>
              <QueueOverviewCard queue={queue} role={role} compact />
              <BedRadarCard beds={beds} compact />
            </div>
            <BedOverviewCard beds={beds} />
          </div>
          {notices.filter(n => !n.is_read).length > 0 && (
            <Panel
              title='Cảnh báo cần đánh giá'
              description='Các ca bệnh khẩn cấp chưa đọc cần bác sĩ tiếp nhận xử lý ngay.'
            >
              <ul className='space-y-2.5'>
                {notices
                  .filter(n => !n.is_read)
                  .slice(0, 5)
                  .map(n => (
                    <li
                      key={n.id}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 border-l-4 bg-card p-3.5 text-sm shadow-none',
                        n.esi === 1 && 'border-l-red-400',
                        n.esi === 2 && 'border-l-orange-400',
                        n.esi === 3 && 'border-l-amber-400',
                        n.esi === 4 && 'border-l-emerald-400',
                        n.esi === 5 && 'border-l-sky-400'
                      )}
                    >
                      <div className='flex min-w-0 items-start gap-3'>
                        <div className='min-w-0'>
                          <p className='font-bold text-primary'>{n.patient_name ?? 'Chưa xác định bệnh nhân'}</p>
                          <p className='mt-1 text-xs text-muted-foreground'>{n.patient_code ?? 'Chưa có'}</p>
                          <div className='mt-1 flex items-center gap-2'>
                            <EsiBadge value={n.esi} />
                            <span className='font-medium text-foreground'>{n.title.replace(/^[^:]+:\s*/, '')}</span>
                          </div>
                        </div>
                      </div>
                      <div className='flex shrink-0 items-center gap-2'>
                        <span className='rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground'>
                          {relativeTime(n.created_at)}
                        </span>
                        {n.visit_code && (
                          <Button
                            variant='outline'
                            size='sm'
                            nativeButton={false}
                            render={<Link href={`/${role}/luot-cap-cuu/${n.visit_code}`} />}
                            className='shrink-0 text-xs'
                          >
                            Xem bệnh nhân
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            </Panel>
          )}
        </>
      )}
      {view === 'intake' && user.permissions.includes('intake') && <Intake patients={patients} role={role} />}
      {view === 'patients' && (
        <Panel
          title='Các lượt cấp cứu'
          description='50 lượt mỗi trang, bao gồm lịch sử ca đã hoàn tất.'
          className='rounded-[14px] border-border/80 shadow-none ring-0'
          headerClassName='!border-border/60 !bg-muted/10 !px-4 !py-3.5 sm:!px-5'
          contentClassName='!p-0'
        >
          <div className='overflow-x-auto'>
            <Table className='[&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'>
            <TableHeader className='bg-muted/25'>
              <TableRow>
                <TableHead className='text-sm font-semibold text-foreground'>Bệnh nhân / Mã BN</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Lý do đến</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>ESI</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Trạng thái</TableHead>
                <TableHead className='text-sm font-semibold text-foreground'>Giường</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visits.map(v => (
                <TableRow key={v.id} className='transition-colors hover:bg-muted/20'>
                  <TableCell>
                    <Link
                      className='text-primary font-medium underline-offset-4 hover:underline'
                      href={`/${role}/luot-cap-cuu/${v.visit_code}`}
                    >
                      {v.patient_name}
                    </Link>
                    <p className='text-muted-foreground mt-1 text-xs'>
                      {v.patient_code || v.visit_code}
                    </p>
                  </TableCell>
                  <TableCell className='max-w-72 truncate'>{v.chief_complaint}</TableCell>
                  <TableCell>
                    <EsiBadge value={v.final_esi} />
                    <p className='text-muted-foreground mt-1 text-xs'>
                      {v.final_esi ? 'Bác sĩ xác nhận' : 'Chờ phân loại lâm sàng'}
                    </p>
                  </TableCell>
                  <TableCell>{statusLabels[v.status]}</TableCell>
                  <TableCell>{v.bed_code ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          {visits.length === 0 && <Empty>Chưa có lượt cấp cứu.</Empty>}
          <div className='border-t border-border/40 px-4 py-2'>
            <Pagination page={page} setPage={setPage} more={visits.length === 50} />
          </div>
        </Panel>
      )}
      {view === 'queue' && (
        <div className='grid items-stretch gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
          <QueueTable queue={queue} role={role} />
          <div className='flex min-w-0 flex-col gap-3'>
            <EsiDistributionCard metrics={metrics} />
            <QueueOverviewCard queue={queue} role={role} />
          </div>
        </div>
      )}
      {view === 'beds' && (
        <>
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            {[
              { label: 'Tổng giường', value: beds.filter(b => b.resource_type === 'bed').length, description: 'Giường trong khoa', Icon: BedDouble },
              { label: 'Đang sử dụng', value: beds.filter(b => b.resource_type === 'bed' && b.status === 'occupied').length, description: 'Đã bố trí bệnh nhân', Icon: Users },
              { label: 'Giường trống', value: beds.filter(b => b.resource_type === 'bed' && b.status === 'available').length, description: 'Sẵn sàng tiếp nhận', Icon: Activity },
              { label: 'Chưa sẵn sàng', value: beds.filter(b => b.resource_type === 'bed' && !['available', 'occupied'].includes(b.status)).length, description: 'Vệ sinh, dự phòng hoặc bảo trì', Icon: Clock }
            ].map(({ label, value, description, Icon }) => (
              <Card key={label} className='min-w-0 gap-0 rounded-2xl border-0 bg-card px-3 py-2.5 shadow-none ring-0'>
                <div className='flex items-center gap-2'>
                  <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-linear-to-b from-white to-zinc-100 text-zinc-800 shadow-sm dark:border-zinc-600 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100'>
                    <Icon className='size-4' />
                  </span>
                  <span className='text-sm font-medium text-muted-foreground'>{label}</span>
                </div>
                <div className='mt-1.5 flex items-baseline gap-1.5'>
                  <span className={cn('text-2xl font-semibold tracking-tight tabular-nums', label === 'Giường trống' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground')}><AnimatedNumber value={value} /></span>
                  <span className='text-[10px] font-medium text-muted-foreground'>giường</span>
                </div>
                <p className='mt-1 text-[10px] text-muted-foreground'>{description}</p>
              </Card>
            ))}
          </div>
          <div className='grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'>
            <div className='flex min-w-0 flex-col gap-3'>
              <BedOverviewCard beds={beds} />
              <BedRadarCard beds={beds} />
            </div>
            <BedMap beds={beds} role={role} visits={visits} canManageBeds={canManageBeds} onStatusChange={updateBed} />
          </div>
          {canManageBeds && (
            <Card className='gap-0 overflow-hidden rounded-2xl border-0 bg-card py-0 shadow-none ring-0'>
              <div className='border-b px-4 py-3 sm:px-5'>
                <CardTitle className='text-base tracking-tight'>Chỉnh trạng thái nhanh</CardTitle>
                <CardDescription className='mt-0.5 text-xs'>Giường có bệnh nhân cần được giải phóng trong hồ sơ ca.</CardDescription>
              </div>
              <div className='grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
                {editableBeds.map(b => {
                    const current = bedStatusOptions.find(option => option.value === b.status) ?? bedStatusOptions[2]
                    const resourceLabel = b.resource_type === 'room' ? 'phòng' : 'giường'

                    return (
                      <div
                        key={b.id}
                        className='flex min-w-0 items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-5'
                      >
                        <span className='text-sm font-semibold tabular-nums'>{b.bed_code}</span>
                        <Select
                          value={b.status}
                          items={bedStatusSelectItems}
                          onValueChange={value => { if (value) void updateBed(b, value) }}
                        >
                          <SelectTrigger
                            aria-label={`Trạng thái ${resourceLabel} ${b.bed_code}`}
                            className={cn('h-9 w-32 shrink-0 border-transparent bg-transparent px-2 shadow-none hover:bg-muted focus-visible:ring-2', current.color)}
                          >
                            <span className={cn('size-2 shrink-0 rounded-full', current.dot)} aria-hidden='true' />
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent align='start' className='rounded-lg p-1'>
                            {bedStatusOptions.map(option => (
                              <SelectItem key={option.value} value={option.value} className='rounded-md py-2'>
                                <span className={cn('size-2 shrink-0 rounded-full', option.dot)} aria-hidden='true' />
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )
                  })}
                {editableBeds.length === 0 && (
                  <p className='text-muted-foreground col-span-full px-5 py-6 text-sm'>Không có giường hoặc phòng trống để chỉnh trạng thái.</p>
                )}
              </div>
            </Card>
          )}
        </>
      )}
      {view === 'detail' && detail && (
        <PatientDetail
          key={detail.id}
          detail={detail}
          beds={beds}
          permissions={user.permissions}
          refresh={refresh}
          aiReady={metrics?.ai.status === 'ok'}
        />
      )}
      {view === 'ai' && metrics && (
        <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card p-0 shadow-none ring-0'>
          <CardContent className='space-y-5 p-4 sm:p-6'>
            <div className='flex items-start gap-3'>
              <div className='bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-xl'>
                <FlaskConical className='size-5' />
              </div>
              <div className='min-w-0 flex-1'>
                <CardTitle className='text-base sm:text-lg'>AI hỗ trợ phân loại</CardTitle>
                <CardDescription className='mt-1'>Thông tin phiên bản, đánh giá và giới hạn nghiên cứu của mô hình.</CardDescription>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                  metrics.ai.status === 'ok'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                }`}
              >
                {{ ok: 'Sẵn sàng', degraded: 'Suy giảm', disabled: 'Đã tắt' }[metrics.ai.status] ?? metrics.ai.status}
              </span>
            </div>
            <dl className='grid gap-3 sm:grid-cols-2'>
              <div className='bg-muted/50 rounded-xl p-3.5'>
                <dt className='text-muted-foreground text-xs font-medium'>Chế độ</dt>
                <dd className='mt-1.5 font-semibold'>{metrics.ai.mode}</dd>
              </div>
              <div className='bg-muted/50 rounded-xl p-3.5'>
                <dt className='text-muted-foreground text-xs font-medium'>Phiên bản mô hình</dt>
                <dd className='mt-1.5 font-semibold'>{metrics.ai.version ?? 'Chưa tải'}</dd>
              </div>
            </dl>

            <div className='flex min-w-0 items-start gap-2.5 rounded-xl border border-border/80 px-3.5 py-3'>
              <Fingerprint className='text-muted-foreground mt-0.5 size-4 shrink-0' />
              <div className='min-w-0'>
                <p className='text-muted-foreground text-xs font-medium'>SHA256</p>
                <p className='mt-1 break-all font-mono text-[11px] leading-relaxed sm:text-xs'>
                  {metrics.ai.artifact_sha256 ?? 'Chưa xác minh'}
                </p>
              </div>
            </div>

            {user.role === 'admin' && user.permissions.includes('model.manage') && (
              <ModelManager onChanged={() => void refresh()} />
            )}

            <section className='rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/20'>
              <div className='mb-3 flex items-center gap-2'>
                <ShieldAlert className='size-4 text-amber-700 dark:text-amber-400' />
                <h3 className='text-sm font-semibold text-amber-950 dark:text-amber-200'>Lưu ý nghiên cứu</h3>
              </div>
              <ul className='space-y-2.5 text-sm leading-relaxed text-amber-950/85 dark:text-amber-100/85'>
                {metrics.ai.limitations.map(l => (
                  <li key={l} className='flex gap-2.5'>
                    <span aria-hidden='true' className='mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-amber-600/70' />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className='grid gap-3 sm:grid-cols-3'>
              {Object.entries(metrics.ai.evaluation).map(([label, value]) => {
                const metricLabels: Record<string, string> = {
                  accuracy: 'Độ chính xác',
                  macro_f1: 'Macro F1',
                  esi_1_2_recall: 'Recall ESI 1–2'
                }

                return (
                  <div key={label} className='rounded-xl border bg-card p-4'>
                    <p className='text-muted-foreground text-xs font-medium'>{metricLabels[label] ?? label}</p>
                    <p className='mt-2 text-2xl font-semibold tracking-tight tabular-nums'>
                      {value == null ? '—' : `${(value * 100).toFixed(1)}%`}
                    </p>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}
      {view === 'ai' && <QueueTable queue={queue} role={role} />}
      {view === 'users' && <StaffPanel canWrite={role === 'admin' && user.permissions.includes('users.write')} />}
      {view === 'audit' && (
        <Panel
          title='Nhật ký thay đổi'
          description='Nhật ký lưu cùng transaction nghiệp vụ; không chứa mật khẩu/token.'
          contentClassName='p-0'
        >
          <form
            className='grid gap-3 border-b p-4 sm:grid-cols-2 xl:grid-cols-4'
            onSubmit={event => {
              event.preventDefault()
              setPage(0)
              setAuditFilters(auditDraft)
            }}
          >
            <Input
              aria-label='Lọc theo người thực hiện'
              placeholder='Người thực hiện hoặc email'
              value={auditDraft.actor}
              onChange={event => setAuditDraft(current => ({ ...current, actor: event.target.value }))}
            />
            <Input
              aria-label='Lọc theo thao tác'
              placeholder='Loại thao tác'
              value={auditDraft.action}
              onChange={event => setAuditDraft(current => ({ ...current, action: event.target.value }))}
            />
            <Input
              aria-label='Lọc theo đối tượng'
              placeholder='Mã đối tượng'
              value={auditDraft.entity_id}
              onChange={event => setAuditDraft(current => ({ ...current, entity_id: event.target.value }))}
            />
            <Input
              aria-label='Lọc theo mã tương quan'
              placeholder='Mã tương quan'
              value={auditDraft.correlation_id}
              onChange={event => setAuditDraft(current => ({ ...current, correlation_id: event.target.value }))}
            />
            <Input
              aria-label='Từ thời điểm'
              type='datetime-local'
              value={auditDraft.from_at}
              onChange={event => setAuditDraft(current => ({ ...current, from_at: event.target.value }))}
            />
            <Input
              aria-label='Đến thời điểm'
              type='datetime-local'
              value={auditDraft.to_at}
              onChange={event => setAuditDraft(current => ({ ...current, to_at: event.target.value }))}
            />
            <div className='flex gap-2 sm:col-span-2'>
              <Button type='submit'>Áp dụng bộ lọc</Button>
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  const empty = { actor: '', action: '', entity_id: '', correlation_id: '', from_at: '', to_at: '' }

                  setAuditDraft(empty)
                  setAuditFilters(empty)
                  setPage(0)
                }}
              >
                Xóa lọc
              </Button>
            </div>
          </form>
          <div className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời điểm</TableHead>
                  <TableHead>Thao tác</TableHead>
                  <TableHead>Người thực hiện</TableHead>
                  <TableHead>Đối tượng</TableHead>
                  <TableHead>Mã tương quan</TableHead>
                  <TableHead>Dữ liệu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {audit.map(a => (
                  <TableRow key={a.id}>
                    <TableCell>{dateTime(a.created_at)}</TableCell>
                    <TableCell title={a.action}>{auditActionLabel(a.action)}</TableCell>
                    <TableCell>{a.user_name}</TableCell>
                    <TableCell className='font-mono text-xs'>{a.entity_id.slice(0, 12)}</TableCell>
                    <TableCell className='font-mono text-xs'>{a.correlation_id?.slice(0, 12) ?? '—'}</TableCell>
                    <TableCell>
                      <code className='text-xs break-all'>{auditPayloadLabel(a.payload)}</code>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {audit.length === 0 && <Empty>Chưa có sự kiện.</Empty>}
          <div className='p-4 border-t border-border/40'>
            <Pagination page={page} setPage={setPage} more={audit.length === 50} />
          </div>
        </Panel>
      )}
      {view === 'alerts' && (
        <Panel
          title='Cảnh báo ESI 1–2'
          description='Danh sách cảnh báo ca bệnh khẩn cấp do hệ thống phát hiện cần bác sĩ đánh giá lâm sàng.'
          className='ring-0 rounded-xl border-border/60 shadow-none'
        >
          <ul className='space-y-3'>
            {notices.map(n => (
              <li
                key={n.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 border-l-4 bg-card p-4 shadow-none transition-colors hover:bg-muted/20',
                  n.is_read
                    ? 'opacity-75'
                    : n.esi === 1
                      ? 'border-l-red-400'
                      : n.esi === 2
                        ? 'border-l-orange-400'
                        : n.esi === 3
                          ? 'border-l-amber-400'
                          : n.esi === 4
                            ? 'border-l-emerald-400'
                            : 'border-l-sky-400'
                )}
              >
                <div className='flex items-start gap-3'>
                  <div className='min-w-0'>
                    <p className='font-bold text-primary'>
                      {n.patient_name ?? 'Chưa xác định bệnh nhân'}
                    </p>
                    <p className='mt-1 text-xs font-medium text-muted-foreground'>{n.patient_code ?? 'Chưa có'}</p>
                    <div className='mt-2 flex items-center gap-2'>
                      <EsiBadge value={n.esi} />
                      <span className='text-sm font-medium text-foreground'>{n.title.replace(/^[^:]+:\s*/, '')}</span>
                    </div>
                    <p className='mt-1 text-xs text-muted-foreground'>{dateTime(n.created_at)}</p>
                    <p className='mt-1 text-xs text-muted-foreground'>
                      {n.esi ? `ESI ${n.esi} · ` : ''}{n.reason ?? 'Không có ghi chú'} ·{' '}
                      {n.status === 'resolved' ? 'Đã xử lý' : n.status === 'read' ? 'Đã đọc' : 'Đang hoạt động'}
                    </p>
                  </div>
                </div>
                <div className='flex shrink-0 flex-wrap items-center gap-2'>
                  <span className='rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground'>
                    {relativeTime(n.created_at)}
                  </span>
                  {n.visit_code && (
                    <Button
                      variant='outline'
                      size='sm'
                      nativeButton={false}
                      render={<Link href={`/${role}/luot-cap-cuu/${n.visit_code}`} />}
                      className='text-xs'
                    >
                      Xem bệnh nhân
                    </Button>
                  )}
                  {user.permissions.includes('notifications.acknowledge') && <Button
                    variant={n.is_read ? 'ghost' : 'outline'}
                    size='sm'
                    disabled={n.is_read || n.status === 'resolved'}
                    onClick={async () => {
                      await api(`/api/v1/notifications/${n.id}/read`, { method: 'PATCH' })
                      await refresh()
                    }}
                    className={cn(
                      'text-xs',
                      !n.is_read && 'border-border text-foreground hover:bg-muted'
                    )}
                  >
                    {n.status === 'resolved' ? 'Đã xử lý' : n.is_read ? 'Đã đọc' : 'Đánh dấu đã đọc'}
                  </Button>}
                </div>
              </li>
            ))}
          </ul>
          {notices.length === 0 && <Empty>Chưa có cảnh báo nào.</Empty>}
        </Panel>
      )}
      {view === 'roles' && <RolesPanel />}
    </div>
    </MotionReplayContext.Provider>
  )
}

function formatWaitingTime(totalMinutes: number) {
  const minutes = Math.max(0, Math.floor(totalMinutes))

  if (minutes < 60) return `${minutes} phút`

  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const remainingMinutes = minutes % 60
  const parts: string[] = []

  if (days) parts.push(`${days} ngày`)
  if (hours) parts.push(`${hours} giờ`)
  if (remainingMinutes) parts.push(`${remainingMinutes} phút`)

  return parts.join(' ')
}

function relativeTime(value: string) {
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 1000))

  if (elapsedSeconds < 60) return 'Vừa xong'
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} phút trước`
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} giờ trước`
  if (elapsedSeconds < 604800) return `${Math.floor(elapsedSeconds / 86400)} ngày trước`

  return dateTime(value)
}

function QueueTable({ queue, role }: { queue: QueueItem[]; role: Role }) {
  const pageSize = 11
  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(queue.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const visibleQueue = queue.slice(currentPage * pageSize, (currentPage + 1) * pageSize)

  return (
    <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 p-0 shadow-none ring-0'>
      <div className='flex items-center justify-between gap-3 px-3 py-2.5'>
        <div>
          <CardTitle className='text-base tracking-tight'>Hàng đợi ED</CardTitle>
        </div>
        <span className='rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs'>
          {queue.length} đang chờ
        </span>
      </div>
      <div className='mx-3 mb-2.5 overflow-x-auto rounded-xl border border-border/60'>
        <Table className='[&_th]:h-10 [&_th]:px-3 [&_td]:px-3 [&_td]:py-2.5'>
        <TableHeader className='bg-muted/40'>
          <TableRow>
            <TableHead className='w-14 whitespace-nowrap text-xs font-medium text-muted-foreground'>STT</TableHead>
            <TableHead className='text-xs font-medium text-muted-foreground'>Bệnh nhân</TableHead>
            <TableHead className='text-xs font-medium text-muted-foreground'>ESI</TableHead>
            <TableHead className='text-xs font-medium text-muted-foreground'>Chờ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleQueue.map(q => (
            <TableRow key={q.visit_id} className='transition-colors hover:bg-muted/20'>
              <TableCell className='w-14 whitespace-nowrap text-sm tabular-nums'>{q.queue_position}</TableCell>
              <TableCell>
                <Link
                  href={`/${role}/luot-cap-cuu/${q.visit_code}`}
                  className='text-primary font-semibold hover:underline'
                >
                  {q.patient_name}
                </Link>
                <p className='text-muted-foreground text-xs'>
                  {q.patient_code || q.visit_code}
                </p>
              </TableCell>
              <TableCell>
                <EsiBadge value={q.esi} />
                <p className='text-muted-foreground mt-1 text-xs'>
                  {q.esi_source === 'clinical_review' ? 'Bác sĩ xác nhận' : 'Chưa phân loại — cần đánh giá'}
                </p>
              </TableCell>
              <TableCell className='whitespace-nowrap font-medium tabular-nums'>{formatWaitingTime(q.waiting_minutes)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        </Table>
      </div>
      {queue.length === 0 && (
        <div className='flex min-h-24 items-center justify-center px-4 py-6'>
          <Empty>Không có bệnh nhân đang chờ.</Empty>
        </div>
      )}
      {queue.length > pageSize && (
        <nav
          aria-label='Phân trang hàng đợi ED'
          className='flex items-center justify-end gap-1.5 border-t px-4 py-3 sm:px-5'
        >
          <Button
            variant='outline'
            size='icon'
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            aria-label='Trang trước'
            className='h-9 w-16 rounded-2xl border-border/70'
          >
            <ChevronLeft className='size-5' />
          </Button>
          {Array.from({ length: pageCount }, (_, index) => index).map(index => (
            <Button
              key={index}
              variant='outline'
              size='icon'
              aria-label={`Trang ${index + 1}`}
              aria-current={index === currentPage ? 'page' : undefined}
              onClick={() => setPage(index)}
              className={cn(
                'h-9 w-12 rounded-2xl border-border/70 text-sm',
                index === currentPage && 'border-foreground bg-foreground text-background hover:bg-foreground/90 hover:text-background'
              )}
            >
              {index + 1}
            </Button>
          ))}
          <Button
            variant='outline'
            size='icon'
            disabled={currentPage === pageCount - 1}
            onClick={() => setPage(currentPage + 1)}
            aria-label='Trang tiếp'
            className='h-9 w-16 rounded-2xl border-border/70'
          >
            <ChevronRight className='size-5' />
          </Button>
        </nav>
      )}
    </Card>
  )
}


function Pagination({ page, setPage, more }: { page: number; setPage: (page: number) => void; more: boolean }) {
  return (
    <nav aria-label='Phân trang danh sách cấp cứu' className='flex items-center justify-end gap-1.5'>
      <Button
        variant='outline'
        size='icon'
        className='h-9 w-16 rounded-2xl border-border/70'
        disabled={!page}
        onClick={() => setPage(page - 1)}
        aria-label='Trang trước'
      >
        <ChevronLeft className='size-5' />
      </Button>

      <Button
        variant='outline'
        size='icon'
        aria-current='page'
        className='h-9 w-12 rounded-2xl border-foreground bg-foreground text-sm text-background hover:bg-foreground/90 hover:text-background'
      >
        {page + 1}
      </Button>

      {more && (
        <Button
          variant='outline'
          size='icon'
          aria-label={`Trang ${page + 2}`}
          onClick={() => setPage(page + 1)}
          className='h-9 w-12 rounded-2xl border-border/70 text-sm'
        >
          {page + 2}
        </Button>
      )}

      <Button
        variant='outline'
        size='icon'
        className='h-9 w-16 rounded-2xl border-border/70'
        disabled={!more}
        onClick={() => setPage(page + 1)}
        aria-label='Trang tiếp'
      >
        <ChevronRight className='size-5' />
      </Button>
    </nav>
  )
}

function RolesPanel() {
  const [roles, setRoles] = useState<{ code: string; name: string; permissions: string[] }[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api<typeof roles>('/api/v1/rbac/roles')
      .then(setRoles)
      .catch(e => setError(e.message))
  }, [])

  return (
    <Panel
      title='Ma trận quyền ED'
      description='Quyền hạn tương ứng của từng vai trò trong hệ thống cấp cứu.'
      contentClassName='p-0'
    >
      {error && (
        <div className='p-4'>
          <Message text={error} error />
        </div>
      )}
      <div className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vai trò</TableHead>
              <TableHead>Quyền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.map(r => (
              <TableRow key={r.code}>
                <TableCell>{r.name}</TableCell>
                <TableCell>{r.permissions.join(', ')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Panel>
  )
}

const esiConfig: Record<
  number,
  {
    name: string
    subtext: string
    badgeClass: string
    barGradient: string
  }
> = {
  1: {
    name: 'Tối khẩn cấp',
    subtext: 'Hồi sinh cấp cứu tức thời',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
    barGradient: 'from-rose-500 to-red-600'
  },
  2: {
    name: 'Cấp cứu',
    subtext: 'Nguy cơ cao, không trì hoãn',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50',
    barGradient: 'from-orange-500 to-amber-500'
  },
  3: {
    name: 'Khẩn cấp',
    subtext: 'Cần nhiều nguồn lực y tế',
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/50 dark:text-yellow-300 dark:border-yellow-800/50',
    barGradient: 'from-amber-400 to-yellow-500'
  },
  4: {
    name: 'Bán khẩn',
    subtext: 'Cần 1 nguồn lực cận lâm sàng',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
    barGradient: 'from-emerald-400 to-teal-500'
  },
  5: {
    name: 'Không khẩn',
    subtext: 'Khám thông thường, xuất viện',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/50',
    barGradient: 'from-sky-400 to-blue-500'
  }
}

function BedRadarCard({ beds, compact = false }: { beds: Bed[]; compact?: boolean }) {
  const bedResources = beds.filter(b => b.resource_type === 'bed')

  const axes = [
    { label: 'Đang dùng', count: bedResources.filter(b => b.status === 'occupied').length, total: bedResources.length },
    { label: 'Trống', count: bedResources.filter(b => b.status === 'available').length, total: bedResources.length },
    { label: 'Vệ sinh', count: bedResources.filter(b => b.status === 'cleaning').length, total: bedResources.length },
    { label: 'Dự phòng', count: bedResources.filter(b => b.status === 'reserved').length, total: bedResources.length },
    { label: 'Bảo trì', count: bedResources.filter(b => b.status === 'maintenance').length, total: bedResources.length }
  ]

  const point = (index: number, radius: number) => {
    const angle = -Math.PI / 2 + index * 2 * Math.PI / axes.length

    return { x: 180 + Math.cos(angle) * radius, y: 155 + Math.sin(angle) * radius }
  }

  const polygon = (radius: number) => axes.map((_, index) => {
    const p = point(index, radius)

    return `${p.x},${p.y}`
  }).join(' ')

  return (
    <Card className='flex-1 gap-0 border-0 p-3 shadow-none ring-0'>
      <CardTitle className='text-base tracking-tight'>Phân tích sử dụng giường</CardTitle>
      <svg viewBox='0 0 360 300' className={cn('mx-auto my-auto w-full', compact ? 'max-w-56' : 'max-w-72')} role='img' aria-label={axes.map(axis => `${axis.label}: ${axis.total ? Math.round(axis.count / axis.total * 100) : 0}%`).join(', ')}>
        {[0.2, 0.4, 0.6, 0.8, 1].map(level => <polygon key={level} points={polygon(105 * level)} fill='none' stroke='var(--border)' strokeWidth='1' />)}
        {axes.map((axis, index) => {
          const end = point(index, 105)
          const label = point(index, 137)

          return <g key={axis.label}>
            <line x1='180' y1='155' x2={end.x} y2={end.y} stroke='var(--border)' />
            <text x={label.x} y={label.y} textAnchor='middle' className='fill-muted-foreground text-sm'>
              <tspan x={label.x}>{axis.label}</tspan>
              <tspan x={label.x} dy='17'><AnimatedNumber svg value={axis.total ? Math.round(axis.count / axis.total * 100) : 0} />%</tspan>
            </text>
          </g>
        })}
        <polygon data-chart-radar points={axes.map((axis, index) => {
          const p = point(index, axis.total ? axis.count / axis.total * 105 : 0)

          return `${p.x},${p.y}`
        }).join(' ')} fill='#fb923c' fillOpacity='0.65' stroke='#f97316' strokeWidth='2' strokeLinejoin='round' />
      </svg>
    </Card>
  )
}

function BedOverviewCard({ beds }: { beds: Bed[] }) {
  const resources = beds.filter(b => b.resource_type === 'bed')

  const zones = [
    { label: 'Hồi sức', items: resources.filter(b => b.zone === 'Resus'), unit: 'giường' },
    { label: 'Cấp cứu', items: resources.filter(b => b.zone === 'Acute'), unit: 'giường' },
    { label: 'Theo dõi', items: resources.filter(b => b.zone === 'Observation'), unit: 'giường' },
    { label: 'Phòng điều trị', items: beds.filter(b => b.resource_type === 'room'), unit: 'phòng' }
  ].map(zone => {
    const totalBeds = zone.items.length
    const occupiedBeds = zone.items.filter(b => b.status === 'occupied').length

    const percentage = totalBeds ? occupiedBeds / totalBeds * 100 : 0

    return { ...zone, totalBeds, occupiedBeds, value: Math.max(percentage, 10), percentage }
  })

  function layoutZones(items: typeof zones, x = 0, y = 0, width = 100, height = 100): Array<(typeof zones)[number] & { x: number; y: number; width: number; height: number }> {
    if (!items.length) return []
    if (items.length === 1) return [{ ...items[0], x, y, width, height }]
    const total = items.reduce((sum, item) => sum + item.value, 0)
    let split = 1
    let firstValue = items[0].value

    while (split < items.length - 1 && Math.abs(firstValue + items[split].value - total / 2) < Math.abs(firstValue - total / 2)) {
      firstValue += items[split].value
      split++
    }

    const ratio = firstValue / total

    return width >= height
      ? [...layoutZones(items.slice(0, split), x, y, width * ratio, height), ...layoutZones(items.slice(split), x + width * ratio, y, width * (1 - ratio), height)]
      : [...layoutZones(items.slice(0, split), x, y, width, height * ratio), ...layoutZones(items.slice(split), x, y + height * ratio, width, height * (1 - ratio))]
  }

  const tiles = layoutZones(zones.filter(zone => zone.value > 0).sort((a, b) => b.value - a.value))

  const stats = [
    { label: 'Tổng giường', value: resources.length },
    { label: 'Đang dùng', value: resources.filter(b => b.status === 'occupied').length },
    { label: 'Còn trống', value: resources.filter(b => b.status === 'available').length }
  ]

  return (
    <Card className='gap-0 border-0 p-3 shadow-none ring-0'>
      <CardTitle className='text-base tracking-tight'>Tình trạng giường</CardTitle>
      <div className='mt-3 flex w-full flex-nowrap gap-2'>
        {stats.map(stat => (
          <div key={stat.label} className='min-w-0 flex-1 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-muted/40'>
            <p className={cn('text-2xl font-semibold tabular-nums', stat.label === 'Còn trống' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground')}><AnimatedNumber value={stat.value} /></p>
            <p className='mt-1 text-[11px] text-muted-foreground'>{stat.label}</p>
          </div>
        ))}
      </div>
      <div className='relative mt-3 aspect-square w-full' aria-label='Tỷ lệ sử dụng theo phân khu'>
            {tiles.map(zone => (
              <div
                data-chart-tile
                key={zone.label}
                className={cn('absolute flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-[3px] border-card p-1 text-center', {
                  'bg-rose-100 text-rose-800': zone.label === 'Hồi sức',
                  'bg-sky-100 text-sky-800': zone.label === 'Cấp cứu',
                  'bg-violet-100 text-violet-800': zone.label === 'Theo dõi',
                  'bg-teal-100 text-teal-800': zone.label === 'Phòng điều trị'
                })}
                style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.width}%`, height: `${zone.height}%` }}
                title={`${zone.label}: ${zone.occupiedBeds}/${zone.totalBeds} đang dùng`}
              >
                <p className='text-[11px] font-semibold sm:text-xs'>{zone.label}</p>
                <p className='mt-1 text-xl font-semibold tabular-nums sm:text-2xl'><AnimatedNumber value={Math.round(zone.percentage)} />%</p>
                <p className='mt-1 text-[10px] sm:text-[11px]'><AnimatedNumber value={zone.totalBeds} /> {zone.unit}</p>
              </div>
            ))}
        {tiles.length === 0 && <p className='flex h-full items-center justify-center text-xs text-muted-foreground'>Chưa có giường đang sử dụng.</p>}
      </div>
      <div className='mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground'>
        <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-rose-500' />Hồi sức</span>
        <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-sky-500' />Cấp cứu</span>
        <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-violet-500' />Theo dõi</span>
        <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-teal-500' />Phòng điều trị</span>
      </div>
    </Card>
  )
}

function QueueOverviewCard({ queue, role, compact = false }: { queue: QueueItem[]; role: Role; compact?: boolean }) {
  const groups = [
    { label: 'ESI 3–5', count: queue.filter(q => q.esi != null && q.esi >= 3 && q.esi <= 5).length, color: '#0ea5e9' },
    { label: 'Chưa phân loại', count: queue.filter(q => !q.esi).length, color: '#f59e0b' },
    { label: 'ESI 1–2', count: queue.filter(q => q.esi === 1 || q.esi === 2).length, color: '#f87171' }
  ]

  let offset = 0

  return (
    <Card className='flex-1 gap-0 border-0 p-3 shadow-none ring-0'>
      <CardTitle className='text-base tracking-tight'>Tổng quan hàng đợi</CardTitle>
      <div className={cn('flex flex-1 flex-col justify-center', compact ? 'py-1.5' : 'py-3')}>
      <div className={cn('relative mx-auto w-full', compact ? 'max-w-52' : 'max-w-72')}>
        <svg viewBox='0 0 240 145' className='w-full' role='img' aria-label={`${queue.length} ca đang chờ trong hàng đợi`}>
          <path d='M 24 120 A 96 96 0 0 1 216 120' fill='none' stroke='currentColor' className='text-muted' strokeWidth='13' strokeLinecap='round' />
          {groups.map(group => {
            const share = queue.length ? group.count / queue.length * 100 : 0
            const start = offset

            offset += share
            const gap = Math.min(7, share * 0.75)
            const startAngle = Math.PI + (start + gap / 2) / 100 * Math.PI
            const endAngle = Math.PI + (start + share - gap / 2) / 100 * Math.PI
            const arc = `M ${120 + 96 * Math.cos(startAngle)} ${120 + 96 * Math.sin(startAngle)} A 96 96 0 0 1 ${120 + 96 * Math.cos(endAngle)} ${120 + 96 * Math.sin(endAngle)}`

            return share > 0 ? (
              <path data-chart-arc key={group.label} d={arc} fill='none' stroke={group.color} strokeWidth='13' strokeLinecap='round' />
            ) : null
          })}
          <text x='120' y='96' textAnchor='middle' className='fill-foreground text-4xl font-semibold'><AnimatedNumber svg value={queue.length} /></text>
          <text x='120' y='115' textAnchor='middle' className='fill-muted-foreground text-[10px]'>ca đang chờ</text>
        </svg>
      </div>
      <div className='flex flex-wrap justify-center gap-x-3 gap-y-2 text-[10px] text-muted-foreground'>
        {groups.map(group => (
          <span key={group.label} className='inline-flex items-center gap-1'>
            <span className='size-1.5 rounded-full' style={{ backgroundColor: group.color }} />
            {group.label} <strong className='text-foreground'><AnimatedNumber value={group.count} /></strong>
          </span>
        ))}
      </div>
      </div>
      <Link href={`/${role}/hang-doi`} className='mt-2 flex items-center justify-center gap-1 rounded-full bg-muted/60 px-3 py-2 text-xs font-medium hover:bg-muted'>
        Xem hàng đợi <ChevronRight className='size-3.5' />
      </Link>
    </Card>
  )
}

function EsiDistributionCard({ metrics }: { metrics: Metrics | null }) {
  const activeVisits = metrics?.active_visits || 0

  const highRiskCount = (metrics?.esi_distribution['1'] ?? 0) + (metrics?.esi_distribution['2'] ?? 0)

  const stableCount =
    (metrics?.esi_distribution['3'] ?? 0) +
    (metrics?.esi_distribution['4'] ?? 0) +
    (metrics?.esi_distribution['5'] ?? 0)

  return (
    <Card className='gap-0 overflow-hidden border-0 p-0 shadow-none ring-0'>
      <div className='flex items-center justify-between gap-3 px-4 py-3.5'>
        <div>
          <CardTitle className='text-base tracking-tight sm:text-lg'>Phân bố ESI</CardTitle>
        </div>
        <span className='shrink-0 rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs sm:text-sm'>
          <AnimatedNumber value={activeVisits} /> ca đang điều trị
        </span>
      </div>

      <div className='px-4 pb-4'>
        {/* Tóm tắt phân loại nguy cơ */}
        <div className='mb-3 grid grid-cols-2 gap-2.5'>
          <div className='rounded-2xl bg-rose-50 px-3 py-3 text-rose-700 sm:px-4 dark:bg-rose-950/20 dark:text-rose-300'>
            <p className='text-xs font-medium sm:text-sm'>ESI 1–2 · Nguy kịch</p>
            <p className='mt-1.5 flex items-baseline gap-1'><span className='text-2xl font-semibold leading-none sm:text-3xl'><AnimatedNumber value={highRiskCount} /></span><span className='text-xs sm:text-sm'>ca</span></p>
          </div>
          <div className='rounded-2xl bg-emerald-50 px-3 py-3 text-emerald-700 sm:px-4 dark:bg-emerald-950/20 dark:text-emerald-300'>
            <p className='text-xs font-medium sm:text-sm'>ESI 3–5 · Ổn định</p>
            <p className='mt-1.5 flex items-baseline gap-1'><span className='text-2xl font-semibold leading-none sm:text-3xl'><AnimatedNumber value={stableCount} /></span><span className='text-xs sm:text-sm'>ca</span></p>
          </div>
        </div>

        {/* Danh sách 5 mức độ ESI */}
        <div className='space-y-2.5 sm:space-y-3'>
          {[1, 2, 3, 4, 5].map(esi => {
            const config = esiConfig[esi]
            const count = metrics?.esi_distribution[String(esi)] ?? 0
            const percentage = activeVisits > 0 ? Math.round((count / activeVisits) * 100) : 0

            return (
              <div key={esi} className='flex items-center gap-3 rounded-2xl px-2 py-2.5 sm:gap-3.5 sm:py-3.5'>
                <div className='relative size-14 shrink-0 sm:size-16' role='img' aria-label={`ESI ${esi}: ${percentage}%`}>
                  <svg viewBox='0 0 64 64' className='size-full -rotate-90' aria-hidden='true' style={{ color: ['#f43f5e', '#f97316', '#eab308', '#10b981', '#0ea5e9'][esi - 1] }}>
                    <circle cx='32' cy='32' r='26' fill='none' stroke='currentColor' strokeOpacity='0.14' strokeWidth='7' />
                    <circle data-chart-ring={percentage} cx='32' cy='32' r='26' fill='none' stroke='currentColor' strokeWidth='7' strokeLinecap='round' pathLength='100' strokeDasharray={`${percentage} 100`} opacity={percentage > 0 ? 1 : 0} />
                  </svg>
                  <span className='absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums sm:text-sm'><AnimatedNumber value={percentage} />%</span>
                </div>
                <div className='min-w-0'>
                  <p className='text-xs font-semibold text-foreground sm:text-sm'>ESI {esi} · {config.name}</p>
                  <p className='mt-1 text-[11px] leading-relaxed text-muted-foreground sm:text-xs'>
                    <AnimatedNumber value={count} /> ca trong ED · {config.subtext}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}

