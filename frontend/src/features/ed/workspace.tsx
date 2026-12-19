'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

import { Activity, BedDouble, Clock, Users, ChevronLeft, ChevronRight, Fingerprint, FlaskConical, Search, ShieldAlert, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Ripple } from '@/components/ui/ripple'
import { api } from '@/lib/api'
import type { SessionUser } from '@/lib/session'
import {
  getBedZoneLabel,
  getRoleLabel,
  getStatusLabel,
  localizeNotificationReason,
  localizeNotificationTitle,
  useLocale,
  type Locale
} from '@/lib/i18n'
import { Intake } from './intake'
import { PatientDetail } from './patient-detail'
import { StaffPanel } from './staff'
import { BedMap } from './bed-map'
import { ModelManager } from './model-manager'
import type { Metrics, Visit, Bed, QueueItem, Patient, Detail, View, Audit, Notice, Role } from './types'
import { bedBadgeTone, visitStatusTone, dateTime, relativeDateTime } from './types'
import { Panel, EsiBadge, Empty, Message } from './ui'
import { cn } from '@/lib/utils'
import { AnimatedNumber, MotionReplayContext, useDashboardMotion } from './dashboard-motion'

const auditActionLabelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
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
    AI_MODEL_SWITCH: 'Chuyển đổi mô hình AI',
    CONNECTION_ERROR: 'Lỗi kết nối máy chủ',
    CLIENT_TIMEOUT: 'Quá thời gian phản hồi',
    API_ERROR: 'Lỗi thao tác hệ thống'
  },
  en: {
    LOGIN: 'Sign in',
    LOGOUT: 'Sign out',
    CREATE_PATIENT: 'Create patient',
    READ_PATIENT: 'View patient record',
    READ_PATIENT_LIST: 'View patient list',
    CREATE_VISIT: 'Create emergency visit',
    READ_VISIT: 'View emergency visit',
    COMPLETE_VISIT: 'Complete emergency visit',
    CREATE_ASSESSMENT: 'Create clinical assessment',
    READ_ASSESSMENTS: 'View clinical assessments',
    CLINICAL_REVIEW: 'Confirm ESI review',
    AI_PREDICTION: 'AI ESI prediction',
    CREATE_CRITICAL_ALERT: 'Create critical alert',
    RESOLVE_CRITICAL_ALERT: 'Resolve critical alert',
    READ_NOTIFICATION: 'Read alert',
    ASSIGN_BED: 'Assign bed',
    RELEASE_BED: 'Release bed',
    TRANSFER_BED: 'Transfer bed',
    BED_STATUS: 'Update bed status',
    QUEUE_ENTER: 'Enter queue',
    QUEUE_EXIT: 'Exit queue',
    QUEUE_REORDER: 'Reorder queue',
    CREATE_USER: 'Create staff account',
    UPDATE_USER: 'Update staff account',
    READ_STAFF_PROFILE: 'View staff profile',
    CHANGE_PASSWORD: 'Change password',
    ADMIN_RESET_PASSWORD: 'Admin password reset',
    RESET_PASSWORD_EMAIL: 'Request password reset',
    AI_MODEL_SWITCH: 'Switch AI model',
    CONNECTION_ERROR: 'Server connection error',
    CLIENT_TIMEOUT: 'Request timeout',
    API_ERROR: 'System operation error'
  }
}

function auditActionLabel(action: string, locale: Locale) {
  return auditActionLabelsByLocale[locale][action] ?? action.replaceAll('_', ' ').toLocaleLowerCase(locale === 'en' ? 'en-US' : 'vi-VN')
}

function auditPayloadLabel(payload: Record<string, unknown>, locale: Locale) {
  return Object.keys(payload).length ? JSON.stringify(payload) : (locale === 'en' ? 'No additional data' : 'Không có dữ liệu bổ sung')
}

function isErrorAuditAction(action: string) {
  return action === 'CONNECTION_ERROR' || action === 'CLIENT_TIMEOUT' || action === 'API_ERROR'
}

const bedStatusOptions = [
  { value: 'available', vi: 'Trống', en: 'Available', color: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
  { value: 'cleaning', vi: 'Vệ sinh', en: 'Cleaning', color: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  { value: 'reserved', vi: 'Dự phòng', en: 'Reserved', color: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-400' }
] as const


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
  const locale = useLocale()
  const en = locale === 'en'
  const searchParams = useSearchParams()

  const forbiddenNotice =
    accessNotice ??
    (searchParams.get('reason') === 'forbidden'
      ? (en ? 'You do not have permission to access the requested feature.' : 'Bạn không có quyền truy cập chức năng vừa yêu cầu.')
      : undefined)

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
  const [visitQuery, setVisitQuery] = useState('')
  const [visitEsiFilter, setVisitEsiFilter] = useState('all')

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
      setError(error instanceof Error ? error.message : (en ? 'Unable to load data' : 'Không thể tải dữ liệu'))
    } finally {
      setBusy(false)
    }
  }, [fetchData, applyData, en])

  useEffect(() => {
    let active = true

    fetchData()
      .then(data => {
        if (active) applyData(data)
      })
      .catch(error => {
        if (active) {
          setError(error instanceof Error ? error.message : (en ? 'Unable to load data' : 'Không thể tải dữ liệu'))
          setBusy(false)
        }
      })

    return () => {
      active = false
    }
  }, [fetchData, applyData, en])

  async function updateBed(bed: Bed, status: string) {
    setError('')
    setBeds(current => current.map(item => item.id === bed.id ? { ...item, status } : item))

    try {
      await api(`/api/v1/beds/${bed.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      applyData(await fetchData())
      toast.success(en ? 'Bed status updated' : 'Đã cập nhật trạng thái giường')
    } catch (error) {
      setBeds(current => current.map(item => item.id === bed.id ? bed : item))
      setError(error instanceof Error ? error.message : (en ? 'Unable to update bed' : 'Không thể cập nhật giường'))
    }
  }

  const avgWaiting = formatAverageWaiting(metrics?.average_waiting_minutes ?? 0, locale)

  const normalizedVisitQuery = visitQuery
    .trim()
    .toLocaleLowerCase('vi-VN')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')

  const visitEsiOptions = [
    { value: 'all', label: en ? 'All ESI' : 'Tất cả ESI', dot: 'bg-zinc-400' },
    { value: '1', label: 'ESI 1', dot: 'bg-red-500' },
    { value: '2', label: 'ESI 2', dot: 'bg-orange-500' },
    { value: '3', label: 'ESI 3', dot: 'bg-amber-500' },
    { value: '4', label: 'ESI 4', dot: 'bg-emerald-500' },
    { value: '5', label: 'ESI 5', dot: 'bg-sky-500' },
    { value: 'unassessed', label: en ? 'Unassessed' : 'Chưa phân loại', dot: 'bg-zinc-300 dark:bg-zinc-600' }
  ] as const

  const visitEsiSelectItems = visitEsiOptions.map(option => ({ value: option.value, label: option.label }))

  const filteredVisits = visits.filter(v => {
    const esi = v.final_esi ?? v.ai_esi

    if (visitEsiFilter === 'unassessed' && esi != null) return false
    if (visitEsiFilter !== 'all' && visitEsiFilter !== 'unassessed' && String(esi ?? '') !== visitEsiFilter) return false

    if (!normalizedVisitQuery) return true

    const haystack = [
      v.patient_name,
      v.patient_code,
      v.visit_code,
      v.chief_complaint,
      v.bed_code,
      esi ? `esi ${esi}` : (en ? 'unassessed' : 'chua phan loai'),
      getStatusLabel(v.status, locale)
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('vi-VN')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replaceAll('đ', 'd')

    return haystack.includes(normalizedVisitQuery)
  })

  const statCardsConfig: Array<{
    label: string
    value: number
    unit: string
    cardBg: string
    badgeBg: string
    subtitle: string
    statusTag: string
    title?: string
  }> = [
      {
        label: en ? 'In ED' : 'Đang trong ED',
        value: metrics?.active_visits ?? 0,
        unit: en ? 'visits' : 'ca',
        cardBg: 'bg-gradient-to-br from-teal-50 via-white to-teal-100/70 dark:from-teal-950/40 dark:via-card dark:to-teal-900/30',
        badgeBg: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300',
        subtitle: en ? 'Active in department' : 'Bệnh nhân đang lưu viện',
        statusTag: en ? 'Real-time' : 'Thời gian thực'
      },
      {
        label: en ? 'Waiting' : 'Đang chờ',
        value: metrics?.waiting_queue ?? 0,
        unit: en ? 'visits' : 'ca',
        cardBg: 'bg-gradient-to-br from-orange-50 via-white to-amber-100/70 dark:from-orange-950/40 dark:via-card dark:to-amber-900/30',
        badgeBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300',
        subtitle: en ? 'Triage queue' : 'Hàng đợi chờ phân loại',
        statusTag: metrics?.waiting_queue ? (en ? 'Action needed' : 'Cần xử lý') : (en ? 'Empty' : 'Đang trống')
      },
      {
        label: en ? 'Available Beds' : 'Giường trống',
        value: metrics?.available_beds ?? 0,
        unit: en ? 'beds' : 'giường',
        cardBg: 'bg-gradient-to-br from-violet-50 via-white to-purple-100/70 dark:from-violet-950/40 dark:via-card dark:to-purple-900/30',
        badgeBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300',
        subtitle: en ? 'Ready for intake' : 'Sẵn sàng tiếp nhận',
        statusTag: `${metrics?.available_beds ?? 0}/${beds.length || 20} ${en ? 'available' : 'khả dụng'}`
      },
      {
        label: en ? 'Avg Wait' : 'Chờ trung bình',
        value: avgWaiting.value,
        unit: avgWaiting.unit,
        title: formatWaitingTime(metrics?.average_waiting_minutes ?? 0, locale),
        cardBg: 'bg-gradient-to-br from-indigo-50 via-white to-blue-100/70 dark:from-indigo-950/40 dark:via-card dark:to-blue-900/30',
        badgeBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300',
        subtitle: en ? 'Wait time since arrival' : 'Thời gian chờ từ lúc tiếp nhận',
        statusTag: en ? 'Target < 15m' : 'Mục tiêu < 15p'
      }
    ]

  const bedStatusSelectItems = bedStatusOptions.map(({ value, vi, en: enLabel }) => ({
    value,
    label: en ? enLabel : vi
  }))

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
        aria-label={en ? 'Loading data' : 'Đang tải dữ liệu'}
        className='flex min-h-56 items-center justify-center rounded-2xl border border-border/60 bg-card'
      >
        <Ripple className='size-16 text-primary/70' />
        <span className='sr-only'>{en ? 'Loading data…' : 'Đang tải dữ liệu…'}</span>
      </div>
    )
  }

  return (
    <MotionReplayContext.Provider value={motionReplay}>
      <div ref={motionScope} className={view === 'dashboard' || view === 'beds' ? 'space-y-3' : 'space-y-6'}>
        {forbiddenNotice && <Message text={forbiddenNotice} error />}
        {error && <Message text={error} error />}
        {metrics?.ai.status === 'disabled' && (
          <Message
            text={
              en
                ? 'Research AI is disabled by deployment policy. Triage and queue rely on authorized clinical staff decisions.'
                : 'AI nghiên cứu đã bị tắt theo chính sách triển khai. Phân loại và hàng đợi sử dụng quyết định của nhân viên lâm sàng được phân quyền.'
            }
          />
        )}
        {view === 'dashboard' && metrics && (
          <>
            <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              {statCardsConfig.map(
                ({ label, value, unit, subtitle, statusTag, title }, index) => (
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
                    <div className='mt-1.5 flex items-baseline gap-1.5' title={title}>
                      <span className='text-2xl font-semibold tracking-tight text-foreground'>
                        <AnimatedNumber value={Number(value)} />
                      </span>
                      <span className='inline-flex shrink-0 items-center text-xs font-medium text-muted-foreground'>
                        {label === (en ? 'Available Beds' : 'Giường trống')
                          ? `/${beds.length || 20} ${en ? 'beds' : 'giường'}`
                          : unit}
                      </span>
                    </div>
                    <div className='mt-1.5 flex items-center justify-between gap-2 text-xs'>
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
              <BedOverviewCard beds={beds} role={role} dashboard />
            </div>
            {notices.filter(n => !n.is_read).length > 0 && (
              <Panel
                title={en ? 'Alerts Requiring Review' : 'Cảnh báo cần đánh giá'}
                description={en ? 'Unread urgent cases requiring immediate physician review.' : 'Các ca bệnh khẩn cấp chưa đọc cần bác sĩ tiếp nhận xử lý ngay.'}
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
                            <p className='font-bold text-primary'>{n.patient_name ?? (en ? 'Unknown patient' : 'Chưa xác định bệnh nhân')}</p>
                            <p className='mt-1 text-xs text-muted-foreground'>{n.patient_code ?? (en ? 'Unavailable' : 'Chưa có')}</p>
                            <div className='mt-1 flex items-center gap-2'>
                              <EsiBadge value={n.esi} />
                              <span className='font-medium text-foreground'>{localizeNotificationTitle(n.title, n.esi, locale)}</span>
                            </div>
                          </div>
                        </div>
                        <div className='flex shrink-0 items-center gap-2'>
                          <span className='rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground'>
                            {relativeDateTime(n.created_at, locale)}
                          </span>
                          {n.visit_code && (
                            <Button
                              variant='outline'
                              size='sm'
                              nativeButton={false}
                              render={<Link href={`/${role}/luot-cap-cuu/${n.visit_code}`} />}
                              className='shrink-0 text-xs'
                            >
                              {en ? 'View patient' : 'Xem bệnh nhân'}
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
            title={en ? 'Emergency Visits' : 'Các lượt cấp cứu'}
            description={en ? '50 visits per page, including completed cases.' : '50 lượt mỗi trang, bao gồm lịch sử ca đã hoàn tất.'}
            action={
              <div className='flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center'>
                <Select
                  value={visitEsiFilter}
                  items={visitEsiSelectItems}
                  onValueChange={value => setVisitEsiFilter(value ?? 'all')}
                >
                  <SelectTrigger
                    aria-label={en ? 'Filter by ESI level' : 'Lọc theo mức ESI'}
                    className='h-9 w-full rounded-xl bg-background text-sm sm:w-40'
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align='start' side='bottom' sideOffset={6} alignItemWithTrigger={false} className='rounded-xl p-1'>
                    {visitEsiOptions.map(option => (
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
                    value={visitQuery}
                    onChange={event => setVisitQuery(event.target.value)}
                    placeholder={en ? 'Search patient, ID, complaint, bed…' : 'Tìm tên, mã BN, lý do, giường…'}
                    aria-label={en ? 'Search emergency visits' : 'Tìm kiếm lượt cấp cứu'}
                    className='h-9 rounded-xl bg-background pr-8 pl-9 text-sm'
                  />
                  {visitQuery && (
                    <button
                      type='button'
                      onClick={() => setVisitQuery('')}
                      aria-label={en ? 'Clear search' : 'Xóa tìm kiếm'}
                      className='absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
                    >
                      <X className='size-3.5' />
                    </button>
                  )}
                </div>
              </div>
            }
            className='flex h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] min-h-[420px] flex-col rounded-[14px] border-border/80 shadow-none ring-0'
            headerClassName='shrink-0 !border-border/60 !bg-muted/10 !px-4 !py-3.5 sm:!px-5'
            contentClassName='flex min-h-0 flex-1 flex-col overflow-hidden !p-0'
          >
            <Table
              containerClassName='min-h-0 flex-1 overflow-auto overscroll-contain'
              className='[&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'
            >
              <TableHeader className='sticky top-0 z-10 bg-card [&_tr]:border-b-0 [&_tr]:bg-muted/25 [&_tr:hover]:bg-muted/25 [&_th]:shadow-[inset_0_-1px_0_var(--border)]'>
                <TableRow>
                  <TableHead className='w-14 whitespace-nowrap text-sm font-semibold text-foreground'>{en ? '#' : 'STT'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Patient / ID' : 'Bệnh nhân / Mã BN'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Chief Complaint' : 'Lý do đến'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>ESI</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Status' : 'Trạng thái'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Bed' : 'Giường'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredVisits.length === 0 ? (
                  <TableRow className='hover:bg-transparent'>
                    <TableCell colSpan={6} className='p-0'>
                      <Empty>
                        {normalizedVisitQuery || visitEsiFilter !== 'all'
                          ? (en ? 'No matching emergency visits.' : 'Không tìm thấy lượt cấp cứu phù hợp.')
                          : (en ? 'No emergency visits yet.' : 'Chưa có lượt cấp cứu.')}
                      </Empty>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredVisits.map((v, index) => (
                    <TableRow key={v.id}>
                      <TableCell className='w-14 whitespace-nowrap text-sm text-muted-foreground tabular-nums'>
                        {page * 50 + index + 1}
                      </TableCell>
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
                      <TableCell className='max-w-72 whitespace-normal' title={v.chief_complaint}>
                        <p className='line-clamp-2 leading-snug'>{v.chief_complaint}</p>
                      </TableCell>
                      <TableCell>
                        <EsiBadge value={v.final_esi ?? v.ai_esi} />
                        <p
                          className={cn(
                            'mt-1 text-xs',
                            v.final_esi == null && v.ai_esi != null
                              ? 'font-medium text-violet-600 dark:text-violet-400'
                              : 'text-muted-foreground'
                          )}
                        >
                          {v.final_esi != null
                            ? (en ? 'Doctor confirmed' : 'Bác sĩ xác nhận')
                            : v.ai_esi != null
                              ? (en ? 'AI suggested' : 'Gợi ý từ AI')
                              : (en ? 'Awaiting clinical triage' : 'Chờ phân loại lâm sàng')}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn('border-0', visitStatusTone[v.status])}>
                          {getStatusLabel(v.status, locale)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {v.bed_code ? (
                          <Badge className={bedBadgeTone}>{v.bed_code}</Badge>
                        ) : (
                          <span className='text-muted-foreground'>—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className='shrink-0 border-t border-border/60 bg-card px-4 py-2.5'>
              <Pagination page={page} setPage={setPage} more={visits.length === 50} />
            </div>
          </Panel>
        )}
        {view === 'queue' && (
          <div className='grid items-stretch gap-3 lg:h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] lg:min-h-[420px] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden'>
            <QueueTable queue={queue} role={role} />
            <div className='min-h-0 min-w-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden lg:h-full lg:overflow-y-auto lg:overscroll-contain'>
              <div className='flex flex-col gap-3'>
                <EsiDistributionCard metrics={metrics} />
                <QueueOverviewCard queue={queue} role={role} compact showLink={false} />
              </div>
            </div>
          </div>
        )}
        {view === 'beds' && (
          <>
            <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              {[
                { key: 'total', label: en ? 'Total Beds' : 'Tổng giường', value: beds.filter(b => b.resource_type === 'bed').length, description: en ? 'Beds in department' : 'Giường trong khoa', Icon: BedDouble },
                { key: 'occupied', label: en ? 'In Use' : 'Đang sử dụng', value: beds.filter(b => b.resource_type === 'bed' && b.status === 'occupied').length, description: en ? 'Assigned to patients' : 'Đã bố trí bệnh nhân', Icon: Users },
                { key: 'available', label: en ? 'Available Beds' : 'Giường trống', value: beds.filter(b => b.resource_type === 'bed' && b.status === 'available').length, description: en ? 'Ready for admission' : 'Sẵn sàng tiếp nhận', Icon: Activity },
                { key: 'unavailable', label: en ? 'Unavailable' : 'Chưa sẵn sàng', value: beds.filter(b => b.resource_type === 'bed' && !['available', 'occupied'].includes(b.status)).length, description: en ? 'Cleaning, reserved, or maintenance' : 'Vệ sinh, dự phòng hoặc bảo trì', Icon: Clock }
              ].map(({ key, label, value, description, Icon }) => (
                <Card key={key} className='min-w-0 gap-0 rounded-2xl border-0 bg-card px-3 py-2.5 shadow-none ring-0'>
                  <div className='flex items-center gap-2'>
                    <span className='flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-linear-to-b from-white to-zinc-100 text-zinc-800 shadow-sm dark:border-zinc-600 dark:from-zinc-700 dark:to-zinc-800 dark:text-zinc-100'>
                      <Icon className='size-4' />
                    </span>
                    <span className='text-sm font-medium text-muted-foreground'>{label}</span>
                  </div>
                  <div className='mt-1.5 flex items-baseline gap-1.5'>
                    <span className={cn('text-2xl font-semibold tracking-tight tabular-nums', key === 'available' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground')}><AnimatedNumber value={value} /></span>
                    <span className='text-xs font-medium text-muted-foreground'>{en ? 'beds' : 'giường'}</span>
                  </div>
                  <p className='mt-1.5 text-xs text-muted-foreground'>{description}</p>
                </Card>
              ))}
            </div>
            <div className='grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'>
              <div className='flex min-w-0 flex-col gap-3'>
                <BedOverviewCard beds={beds} role={role} />
                <BedRadarCard beds={beds} />
              </div>
              <BedMap beds={beds} role={role} visits={visits} canManageBeds={canManageBeds} onStatusChange={updateBed} />
            </div>
            {canManageBeds && (
              <Card className='gap-0 overflow-hidden rounded-2xl border-0 bg-card py-0 shadow-none ring-0'>
                <div className='border-b px-4 py-3 sm:px-5'>
                  <CardTitle className='text-base tracking-tight'>{en ? 'Quick Status Update' : 'Chỉnh trạng thái nhanh'}</CardTitle>
                  <CardDescription className='mt-0.5 text-xs'>{en ? 'Occupied beds must be released inside the visit record.' : 'Giường có bệnh nhân cần được giải phóng trong hồ sơ ca.'}</CardDescription>
                </div>
                <div className='grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
                  {editableBeds.map(b => {
                    const current = bedStatusOptions.find(option => option.value === b.status) ?? bedStatusOptions[2]
                    const resourceLabel = b.resource_type === 'room' ? (en ? 'room' : 'phòng') : (en ? 'bed' : 'giường')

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
                            aria-label={en ? `Status for ${resourceLabel} ${b.bed_code}` : `Trạng thái ${resourceLabel} ${b.bed_code}`}
                            className={cn('h-9 w-32 shrink-0 border-transparent bg-transparent px-2 shadow-none hover:bg-muted focus-visible:ring-2', current.color)}
                          >
                            <span className={cn('size-2 shrink-0 rounded-full', current.dot)} aria-hidden='true' />
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent align='start' className='rounded-lg p-1'>
                            {bedStatusOptions.map(option => (
                              <SelectItem key={option.value} value={option.value} className='rounded-md py-2'>
                                <span className={cn('size-2 shrink-0 rounded-full', option.dot)} aria-hidden='true' />
                                {en ? option.en : option.vi}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )
                  })}
                  {editableBeds.length === 0 && (
                    <p className='text-muted-foreground col-span-full px-5 py-6 text-sm'>{en ? 'No available beds or rooms to update status.' : 'Không có giường hoặc phòng trống để chỉnh trạng thái.'}</p>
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
          <Card className='flex h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] min-h-[420px] flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card p-0 shadow-none ring-0'>
            <div className='flex shrink-0 items-start gap-3 border-b border-border/60 bg-muted/10 px-4 py-3.5 sm:px-6'>
              <div className='bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-xl'>
                <FlaskConical className='size-5' />
              </div>
              <div className='min-w-0 flex-1'>
                <CardTitle className='text-base sm:text-lg'>{en ? 'AI Triage Decision Support' : 'AI hỗ trợ phân loại'}</CardTitle>
                <CardDescription className='mt-1'>{en ? 'Model version, evaluation metrics, and research limitations.' : 'Thông tin phiên bản, đánh giá và giới hạn nghiên cứu của mô hình.'}</CardDescription>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${metrics.ai.status === 'ok'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
              >
                {({
                  ok: en ? 'Ready' : 'Sẵn sàng',
                  degraded: en ? 'Degraded' : 'Suy giảm',
                  disabled: en ? 'Disabled' : 'Đã tắt'
                })[metrics.ai.status] ?? metrics.ai.status}
              </span>
            </div>
            <CardContent className='min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6'>
              <dl className='grid gap-3 sm:grid-cols-2'>
                <div className='bg-muted/50 rounded-xl p-3.5'>
                  <dt className='text-muted-foreground text-xs font-medium'>{en ? 'Mode' : 'Chế độ'}</dt>
                  <dd className='mt-1.5 font-semibold'>{metrics.ai.mode}</dd>
                </div>
                <div className='bg-muted/50 rounded-xl p-3.5'>
                  <dt className='text-muted-foreground text-xs font-medium'>{en ? 'Model version' : 'Phiên bản mô hình'}</dt>
                  <dd className='mt-1.5 font-semibold'>{metrics.ai.version ?? (en ? 'Not loaded' : 'Chưa tải')}</dd>
                </div>
              </dl>

              <div className='flex min-w-0 items-start gap-2.5 rounded-xl border border-border/80 px-3.5 py-3'>
                <Fingerprint className='text-muted-foreground mt-0.5 size-4 shrink-0' />
                <div className='min-w-0'>
                  <p className='text-muted-foreground text-xs font-medium'>SHA256</p>
                  <p className='mt-1 break-all font-mono text-[11px] leading-relaxed sm:text-xs'>
                    {metrics.ai.artifact_sha256 ?? (en ? 'Unverified' : 'Chưa xác minh')}
                  </p>
                </div>
              </div>

              {user.role === 'admin' && user.permissions.includes('model.manage') && (
                <ModelManager onChanged={() => void refresh()} />
              )}

              <section className='rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/20'>
                <div className='mb-3 flex items-center gap-2'>
                  <ShieldAlert className='size-4 text-amber-700 dark:text-amber-400' />
                  <h3 className='text-sm font-semibold text-amber-950 dark:text-amber-200'>{en ? 'Research Limitations' : 'Lưu ý nghiên cứu'}</h3>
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
                    accuracy: en ? 'Accuracy' : 'Độ chính xác',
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
        {view === 'users' && <StaffPanel canWrite={role === 'admin' && user.permissions.includes('users.write')} />}
        {view === 'audit' && (
          <Panel
            title={en ? 'Audit Log' : 'Nhật ký thay đổi'}
            description={en ? 'Logs are committed in the same transaction; passwords and tokens are never stored.' : 'Nhật ký lưu cùng transaction nghiệp vụ; không chứa mật khẩu/token.'}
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
                aria-label={en ? 'Filter by actor' : 'Lọc theo người thực hiện'}
                placeholder={en ? 'Actor name or email' : 'Người thực hiện hoặc email'}
                value={auditDraft.actor}
                onChange={event => setAuditDraft(current => ({ ...current, actor: event.target.value }))}
              />
              <Input
                aria-label={en ? 'Filter by action' : 'Lọc theo thao tác'}
                placeholder={en ? 'Action type' : 'Loại thao tác'}
                value={auditDraft.action}
                onChange={event => setAuditDraft(current => ({ ...current, action: event.target.value }))}
              />
              <Input
                aria-label={en ? 'Filter by entity' : 'Lọc theo đối tượng'}
                placeholder={en ? 'Entity ID' : 'Mã đối tượng'}
                value={auditDraft.entity_id}
                onChange={event => setAuditDraft(current => ({ ...current, entity_id: event.target.value }))}
              />
              <Input
                aria-label={en ? 'Filter by correlation ID' : 'Lọc theo mã tương quan'}
                placeholder={en ? 'Correlation ID' : 'Mã tương quan'}
                value={auditDraft.correlation_id}
                onChange={event => setAuditDraft(current => ({ ...current, correlation_id: event.target.value }))}
              />
              <Input
                aria-label={en ? 'From timestamp' : 'Từ thời điểm'}
                type='datetime-local'
                value={auditDraft.from_at}
                onChange={event => setAuditDraft(current => ({ ...current, from_at: event.target.value }))}
              />
              <Input
                aria-label={en ? 'To timestamp' : 'Đến thời điểm'}
                type='datetime-local'
                value={auditDraft.to_at}
                onChange={event => setAuditDraft(current => ({ ...current, to_at: event.target.value }))}
              />
              <div className='flex gap-2 sm:col-span-2'>
                <Button type='submit'>{en ? 'Apply Filters' : 'Áp dụng bộ lọc'}</Button>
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
                  {en ? 'Clear Filters' : 'Xóa lọc'}
                </Button>
              </div>
            </form>
            <div className='overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{en ? 'Timestamp' : 'Thời điểm'}</TableHead>
                    <TableHead>{en ? 'Action' : 'Thao tác'}</TableHead>
                    <TableHead>{en ? 'Actor' : 'Người thực hiện'}</TableHead>
                    <TableHead>{en ? 'Entity' : 'Đối tượng'}</TableHead>
                    <TableHead>{en ? 'Correlation ID' : 'Mã tương quan'}</TableHead>
                    <TableHead>{en ? 'Payload' : 'Dữ liệu'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audit.map(a => {
                    const isErrorRow = isErrorAuditAction(a.action)
                    const description = typeof a.payload?.description === 'string' ? a.payload.description : ''
                    const errorCode = typeof a.payload?.error_code === 'string' ? a.payload.error_code : ''
                    const statusCode = typeof a.payload?.status_code === 'number' ? a.payload.status_code : null
                    const method = typeof a.payload?.method === 'string' ? a.payload.method : ''
                    const endpoint = typeof a.payload?.path === 'string' ? a.payload.path : ''
                    const technicalDetail = typeof a.payload?.technical_detail === 'string' ? a.payload.technical_detail : ''
                    const occurredAt = typeof a.payload?.occurred_at === 'string' ? a.payload.occurred_at : ''

                    return (
                      <TableRow key={a.id} className={isErrorRow ? 'bg-rose-50/40 dark:bg-rose-950/10' : undefined}>
                        <TableCell title={dateTime(a.created_at, locale)}>{relativeDateTime(a.created_at, locale)}</TableCell>
                        <TableCell title={a.action}>
                          {isErrorRow ? (
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                                a.action === 'CLIENT_TIMEOUT'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300'
                                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300'
                              )}
                            >
                              {auditActionLabel(a.action, locale)}
                            </span>
                          ) : (
                            auditActionLabel(a.action, locale)
                          )}
                        </TableCell>
                        <TableCell>{a.user_name}</TableCell>
                        <TableCell className='font-mono text-xs'>{a.entity_id.slice(0, 12)}</TableCell>
                        <TableCell className='font-mono text-xs'>{a.correlation_id?.slice(0, 12) ?? '—'}</TableCell>
                        <TableCell className='max-w-md'>
                          {isErrorRow && description ? (
                            <div className='space-y-1 text-xs'>
                              <p className='font-medium text-rose-700 dark:text-rose-300'>{description}</p>
                              <p className='font-mono text-[11px] text-muted-foreground break-all'>
                                {[
                                  statusCode !== null ? `HTTP ${statusCode}` : '',
                                  errorCode,
                                  method && endpoint ? `${method} ${endpoint}` : ''
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              {technicalDetail && (
                                <p className='text-[11px] text-muted-foreground break-all'>
                                  {en ? 'Cause: ' : 'Nguyên nhân: '}
                                  {technicalDetail}
                                </p>
                              )}
                              {occurredAt && (
                                <p className='text-[11px] text-muted-foreground'>
                                  {en ? 'Occurred at: ' : 'Thời điểm phát sinh: '}
                                  {dateTime(occurredAt, locale)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <code className='text-xs break-all'>{auditPayloadLabel(a.payload, locale)}</code>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            {audit.length === 0 && <Empty>{en ? 'No events recorded.' : 'Chưa có sự kiện.'}</Empty>}
            <div className='p-4 border-t border-border/40'>
              <Pagination page={page} setPage={setPage} more={audit.length === 50} />
            </div>
          </Panel>
        )}
        {view === 'alerts' && (
          <Panel
            title={en ? 'ESI 1–2 Alerts' : 'Cảnh báo ESI 1–2'}
            description={en ? 'Urgent case alerts detected by the system requiring clinical evaluation.' : 'Danh sách cảnh báo ca bệnh khẩn cấp do hệ thống phát hiện cần bác sĩ đánh giá lâm sàng.'}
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
                        {n.patient_name ?? (en ? 'Unknown Patient' : 'Chưa xác định bệnh nhân')}
                      </p>
                      <p className='mt-1 text-xs font-medium text-muted-foreground'>{n.patient_code ?? (en ? 'N/A' : 'Chưa có')}</p>
                      <div className='mt-2 flex items-center gap-2'>
                        <EsiBadge value={n.esi} />
                        <span className='text-sm font-medium text-foreground'>
                          {localizeNotificationTitle(n.title, n.esi, locale).replace(/^[^:]+:\s*/, '')}
                        </span>
                      </div>
                      <p className='mt-1 text-xs text-muted-foreground' title={dateTime(n.created_at, locale)}>{relativeDateTime(n.created_at, locale)}</p>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {n.esi ? `ESI ${n.esi} · ` : ''}{localizeNotificationReason(n.reason, locale)} ·{' '}
                        {n.status === 'resolved' ? (en ? 'Resolved' : 'Đã xử lý') : n.status === 'read' ? (en ? 'Read' : 'Đã đọc') : (en ? 'Active' : 'Đang hoạt động')}
                      </p>
                    </div>
                  </div>
                  <div className='flex shrink-0 flex-wrap items-center gap-2'>
                    <span className='rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground'>
                      {relativeDateTime(n.created_at, locale)}
                    </span>
                    {n.visit_code && (
                      <Button
                        variant='outline'
                        size='sm'
                        nativeButton={false}
                        render={<Link href={`/${role}/luot-cap-cuu/${n.visit_code}`} />}
                        className='text-xs'
                      >
                        {en ? 'View patient' : 'Xem bệnh nhân'}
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
                      {n.status === 'resolved' ? (en ? 'Resolved' : 'Đã xử lý') : n.is_read ? (en ? 'Read' : 'Đã đọc') : (en ? 'Mark as read' : 'Đánh dấu đã đọc')}
                    </Button>}
                  </div>
                </li>
              ))}
            </ul>
            {notices.length === 0 && <Empty>{en ? 'No alerts yet.' : 'Chưa có cảnh báo nào.'}</Empty>}
          </Panel>
        )}
        {view === 'roles' && <RolesPanel />}
      </div>
    </MotionReplayContext.Provider>
  )
}

function formatAverageWaiting(totalMinutes: number, locale: Locale = 'vi'): { value: number; unit: string } {
  const en = locale === 'en'
  const minutes = Math.max(0, Math.round(totalMinutes))

  if (minutes < 60) return { value: minutes, unit: en ? 'min' : 'phút' }
  if (minutes < 1440) return { value: Math.round(minutes / 60), unit: en ? 'hr' : 'giờ' }

  const totalDays = Math.floor(minutes / 1440)

  if (totalDays < 30) return { value: Math.round(minutes / 1440), unit: en ? 'd' : 'ngày' }

  if (totalDays < 365) {
    const months = Math.floor(totalDays / 30)
    const remainingDays = totalDays % 30

    if (en) return { value: months, unit: remainingDays ? `mo ${remainingDays}d` : 'mo' }

    return { value: months, unit: remainingDays ? `tháng ${remainingDays} ngày` : 'tháng' }
  }

  const years = Math.floor(totalDays / 365)
  const remainingMonths = Math.floor((totalDays % 365) / 30)

  if (en) return { value: years, unit: remainingMonths ? `yr ${remainingMonths}mo` : 'yr' }

  return { value: years, unit: remainingMonths ? `năm ${remainingMonths} tháng` : 'năm' }
}

function formatWaitingTime(totalMinutes: number, locale: Locale = 'vi') {
  const en = locale === 'en'
  const minutes = Math.max(0, Math.floor(totalMinutes))

  if (minutes < 60) return `${minutes} ${en ? 'min' : 'phút'}`

  const totalDays = Math.floor(minutes / 1440)
  const years = Math.floor(totalDays / 365)
  const months = Math.floor((totalDays % 365) / 30)
  const days = (totalDays % 365) % 30
  const hours = Math.floor((minutes % 1440) / 60)
  const remainingMinutes = minutes % 60
  const parts: string[] = []

  if (years) parts.push(`${years} ${en ? 'yr' : 'năm'}`)
  if (months) parts.push(`${months} ${en ? 'mo' : 'tháng'}`)
  if (days) parts.push(`${days} ${en ? 'd' : 'ngày'}`)
  if (hours) parts.push(`${hours} ${en ? 'hr' : 'giờ'}`)
  if (remainingMinutes) parts.push(`${remainingMinutes} ${en ? 'min' : 'phút'}`)

  return parts.join(' ')
}

function QueueTable({ queue, role }: { queue: QueueItem[]; role: Role }) {
  const locale = useLocale()
  const en = locale === 'en'
  const pageSize = 13
  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(queue.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const visibleQueue = queue.slice(currentPage * pageSize, (currentPage + 1) * pageSize)

  return (
    <Card className='flex h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] min-h-[420px] flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card p-0 shadow-none ring-0 lg:h-full lg:min-h-0'>
      <div className='flex shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-muted/10 px-4 py-3.5 sm:px-5'>
        <div>
          <CardTitle className='text-base tracking-tight'>{en ? 'ED Queue' : 'Hàng đợi ED'}</CardTitle>
        </div>
        <span className='rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs'>
          {queue.length} {en ? 'in queue' : 'trong hàng đợi'}
        </span>
      </div>
      <div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
        <Table
          containerClassName='min-h-0 flex-1 overflow-auto overscroll-contain'
          className='[&_th]:h-10 [&_th]:px-4 [&_td]:px-4 [&_td]:py-2.5 sm:[&_th]:px-5 sm:[&_td]:px-5'
        >
          <TableHeader className='sticky top-0 z-10 bg-card [&_tr]:border-b-0 [&_tr]:bg-muted/25 [&_tr:hover]:bg-muted/25 [&_th]:shadow-[inset_0_-1px_0_var(--border)]'>
            <TableRow>
              <TableHead className='w-14 whitespace-nowrap text-sm font-semibold text-foreground'>{en ? '#' : 'STT'}</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Patient' : 'Bệnh nhân'}</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>ESI</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Bed' : 'Giường'}</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Wait' : 'Chờ'}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleQueue.length === 0 ? (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={5} className='p-0'>
                  <div className='flex min-h-24 items-center justify-center px-4 py-6'>
                    <Empty>{en ? 'No patients waiting in queue.' : 'Không có bệnh nhân đang chờ.'}</Empty>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              visibleQueue.map(q => (
                <TableRow key={q.visit_id}>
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
                      {q.esi_source === 'clinical_review'
                        ? (en ? 'Doctor confirmed' : 'Bác sĩ xác nhận')
                        : (en ? 'Unassessed — needs review' : 'Chưa phân loại — cần đánh giá')}
                    </p>
                  </TableCell>
                  <TableCell className='whitespace-nowrap'>
                    {q.bed_code ? (
                      <span className='inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'>
                        {q.bed_code}
                      </span>
                    ) : (
                      <span className='text-muted-foreground text-xs'>—</span>
                    )}
                  </TableCell>
                  <TableCell className='whitespace-nowrap font-medium tabular-nums'>{formatWaitingTime(q.waiting_minutes, locale)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <nav
        aria-label={en ? 'ED queue pagination' : 'Phân trang hàng đợi ED'}
        className='flex shrink-0 items-center justify-end gap-1.5 border-t border-border/60 bg-card px-4 py-2.5 sm:px-5'
      >
        <Button
          variant='outline'
          size='icon'
          disabled={currentPage === 0}
          onClick={() => setPage(currentPage - 1)}
          aria-label={en ? 'Previous page' : 'Trang trước'}
          className='h-9 w-16 rounded-2xl border-border/70'
        >
          <ChevronLeft className='size-5' />
        </Button>
        {Array.from({ length: pageCount }, (_, index) => index).map(index => (
          <Button
            key={index}
            variant='outline'
            size='icon'
            aria-label={en ? `Page ${index + 1}` : `Trang ${index + 1}`}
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
          aria-label={en ? 'Next page' : 'Trang tiếp'}
          className='h-9 w-16 rounded-2xl border-border/70'
        >
          <ChevronRight className='size-5' />
        </Button>
      </nav>
    </Card>
  )
}


function Pagination({ page, setPage, more }: { page: number; setPage: (page: number) => void; more: boolean }) {
  const en = useLocale() === 'en'

  return (
    <nav aria-label={en ? 'Emergency list pagination' : 'Phân trang danh sách cấp cứu'} className='flex items-center justify-end gap-1.5'>
      <Button
        variant='outline'
        size='icon'
        className='h-9 w-16 rounded-2xl border-border/70'
        disabled={!page}
        onClick={() => setPage(page - 1)}
        aria-label={en ? 'Previous page' : 'Trang trước'}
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
          aria-label={en ? `Page ${page + 2}` : `Trang ${page + 2}`}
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
        aria-label={en ? 'Next page' : 'Trang tiếp'}
      >
        <ChevronRight className='size-5' />
      </Button>
    </nav>
  )
}

function RolesPanel() {
  const locale = useLocale()
  const en = locale === 'en'
  const [roles, setRoles] = useState<{ code: string; name: string; permissions: string[] }[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api<typeof roles>('/api/v1/rbac/roles')
      .then(setRoles)
      .catch(e => setError(e.message))
  }, [])

  return (
    <Panel
      title={en ? 'ED Role Permissions Matrix' : 'Ma trận quyền ED'}
      description={en ? 'Permissions assigned to each role in the emergency department system.' : 'Quyền hạn tương ứng của từng vai trò trong hệ thống cấp cứu.'}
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
              <TableHead>{en ? 'Role' : 'Vai trò'}</TableHead>
              <TableHead>{en ? 'Permissions' : 'Quyền'}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles.map(r => (
              <TableRow key={r.code}>
                <TableCell>{getRoleLabel(r.code, locale) || r.name}</TableCell>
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
    name: { vi: string; en: string }
    subtext: { vi: string; en: string }
    badgeClass: string
    barGradient: string
  }
> = {
  1: {
    name: { vi: 'Tối khẩn cấp', en: 'Resuscitation' },
    subtext: { vi: 'Hồi sinh cấp cứu tức thời', en: 'Immediate life-saving care' },
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
    barGradient: 'from-rose-500 to-red-600'
  },
  2: {
    name: { vi: 'Cấp cứu', en: 'Emergent' },
    subtext: { vi: 'Nguy cơ cao, không trì hoãn', en: 'High risk, do not delay' },
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50',
    barGradient: 'from-orange-500 to-amber-500'
  },
  3: {
    name: { vi: 'Khẩn cấp', en: 'Urgent' },
    subtext: { vi: 'Cần nhiều nguồn lực y tế', en: 'Multiple clinical resources' },
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/50 dark:text-yellow-300 dark:border-yellow-800/50',
    barGradient: 'from-amber-400 to-yellow-500'
  },
  4: {
    name: { vi: 'Bán khẩn', en: 'Less Urgent' },
    subtext: { vi: 'Cần 1 nguồn lực cận lâm sàng', en: 'Single clinical resource' },
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
    barGradient: 'from-emerald-400 to-teal-500'
  },
  5: {
    name: { vi: 'Không khẩn', en: 'Non-Urgent' },
    subtext: { vi: 'Khám thông thường, xuất viện', en: 'Routine care, discharge' },
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/50',
    barGradient: 'from-sky-400 to-blue-500'
  }
}

function BedRadarCard({ beds, compact = false }: { beds: Bed[]; compact?: boolean }) {
  const en = useLocale() === 'en'
  const bedResources = beds.filter(b => b.resource_type === 'bed')

  const axes = [
    { key: 'occupied', label: en ? 'In Use' : 'Đang dùng', count: bedResources.filter(b => b.status === 'occupied').length, total: bedResources.length },
    { key: 'available', label: en ? 'Available' : 'Trống', count: bedResources.filter(b => b.status === 'available').length, total: bedResources.length },
    { key: 'cleaning', label: en ? 'Cleaning' : 'Vệ sinh', count: bedResources.filter(b => b.status === 'cleaning').length, total: bedResources.length },
    { key: 'reserved', label: en ? 'Reserved' : 'Dự phòng', count: bedResources.filter(b => b.status === 'reserved').length, total: bedResources.length },
    { key: 'maintenance', label: en ? 'Maint.' : 'Bảo trì', count: bedResources.filter(b => b.status === 'maintenance').length, total: bedResources.length }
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
      <CardTitle className='text-base tracking-tight'>{en ? 'Bed Utilization Analysis' : 'Phân tích sử dụng giường'}</CardTitle>
      <svg viewBox='16 2 328 292' className={cn('mx-auto my-auto w-full', compact ? 'max-w-[290px]' : 'max-w-[340px]')} role='img' aria-label={axes.map(axis => `${axis.label}: ${axis.total ? Math.round(axis.count / axis.total * 100) : 0}%`).join(', ')}>
        {[0.2, 0.4, 0.6, 0.8, 1].map(level => <polygon key={level} points={polygon(105 * level)} fill='none' stroke='var(--border)' strokeWidth='1' />)}
        {axes.map((axis, index) => {
          const end = point(index, 105)
          const label = point(index, 137)

          return <g key={axis.key}>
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

function BedOverviewCard({ beds, role, dashboard = false }: { beds: Bed[]; role: Role; dashboard?: boolean }) {
  const locale = useLocale()
  const en = locale === 'en'
  const resources = beds.filter(b => b.resource_type === 'bed')
  const canOpenBedMap = dashboard && (role === 'nurse' || role === 'doctor' || role === 'admin')
  const unavailableBeds = resources.filter(b => b.status !== 'available' && b.status !== 'occupied').length

  const zones = [
    { key: 'Resus', label: getBedZoneLabel('Resus', locale), items: resources.filter(b => b.zone === 'Resus'), unit: en ? 'beds' : 'giường' },
    { key: 'Acute', label: getBedZoneLabel('Acute', locale), items: resources.filter(b => b.zone === 'Acute'), unit: en ? 'beds' : 'giường' },
    { key: 'Observation', label: getBedZoneLabel('Observation', locale), items: resources.filter(b => b.zone === 'Observation'), unit: en ? 'beds' : 'giường' },
    { key: 'room', label: en ? 'Treatment Rooms' : 'Phòng điều trị', items: beds.filter(b => b.resource_type === 'room'), unit: en ? 'rooms' : 'phòng' }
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
    { key: 'total', label: en ? 'Total Beds' : 'Tổng giường', value: resources.length },
    { key: 'occupied', label: en ? 'In Use' : 'Đang dùng', value: resources.filter(b => b.status === 'occupied').length },
    { key: 'available', label: en ? 'Available' : 'Còn trống', value: resources.filter(b => b.status === 'available').length }
  ]

  return (
    <Card className={cn('gap-0 border-0 p-3 shadow-none ring-0', dashboard && 'relative flex flex-col', canOpenBedMap && 'cursor-pointer transition-shadow hover:shadow-sm')}>
      <CardTitle className='text-base tracking-tight'>{en ? 'Bed Status' : 'Tình trạng giường'}</CardTitle>
      <div className='mt-3 flex w-full flex-nowrap gap-2'>
        {stats.map(stat => (
          <div key={stat.key} className='min-w-0 flex-1 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-muted/40'>
            <p className={cn('text-2xl font-semibold tabular-nums', stat.key === 'available' ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground')}><AnimatedNumber value={stat.value} /></p>
            <p className='mt-1 text-[11px] text-muted-foreground'>{stat.label}</p>
          </div>
        ))}
      </div>
      <div className={cn('relative mt-3 w-full', dashboard ? 'aspect-[1.05] min-h-72 lg:aspect-auto lg:min-h-0 lg:flex-1' : 'aspect-square')} aria-label={en ? 'Utilization rate by zone' : 'Tỷ lệ sử dụng theo phân khu'}>
        {tiles.map(zone => (
          <div
            data-chart-tile
            key={zone.key}
            className={cn('absolute flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl border-[3px] border-card p-1 text-center', {
              'bg-rose-100 text-rose-800': zone.key === 'Resus',
              'bg-sky-100 text-sky-800': zone.key === 'Acute',
              'bg-violet-100 text-violet-800': zone.key === 'Observation',
              'bg-teal-100 text-teal-800': zone.key === 'room'
            })}
            style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.width}%`, height: `${zone.height}%` }}
            title={`${zone.label}: ${zone.occupiedBeds}/${zone.totalBeds} ${en ? 'in use' : 'đang dùng'}`}
          >
            <p className={dashboard ? 'text-sm font-semibold sm:text-base' : 'text-[11px] font-semibold sm:text-xs'}>{zone.label}</p>
            <p className={dashboard ? 'mt-1 text-2xl font-semibold tabular-nums sm:text-3xl' : 'mt-1 text-xl font-semibold tabular-nums sm:text-2xl'}><AnimatedNumber value={Math.round(zone.percentage)} />%</p>
            <p className={dashboard ? 'mt-1 text-xs font-medium sm:text-sm' : 'mt-1 text-[10px] sm:text-[11px]'}>{dashboard && <><AnimatedNumber value={zone.occupiedBeds} />/</>}<AnimatedNumber value={zone.totalBeds} /> {zone.unit}{dashboard && (en ? ' in use' : ' đang dùng')}</p>
          </div>
        ))}
        {tiles.length === 0 && <p className='flex h-full items-center justify-center text-xs text-muted-foreground'>{en ? 'No beds currently in use.' : 'Chưa có giường đang sử dụng.'}</p>}
      </div>
      {dashboard ? (
        <div className='mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs'>
          <span className='text-muted-foreground'>{unavailableBeds} {en ? 'beds cleaning/reserved' : 'giường vệ sinh/dự phòng'}</span>
          {canOpenBedMap && <span className='inline-flex items-center gap-1 font-semibold text-primary'>{en ? 'View bed map' : 'Xem điều phối giường'} <ChevronRight className='size-4' aria-hidden='true' /></span>}
        </div>
      ) : (
        <div className='mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground'>
          <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-rose-500' />{getBedZoneLabel('Resus', locale)}</span>
          <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-sky-500' />{getBedZoneLabel('Acute', locale)}</span>
          <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-violet-500' />{getBedZoneLabel('Observation', locale)}</span>
          <span className='inline-flex items-center gap-1'><span className='size-2 rounded-full bg-teal-500' />{en ? 'Treatment Rooms' : 'Phòng điều trị'}</span>
        </div>
      )}
      {canOpenBedMap && <Link href={`/${role}/giuong`} aria-label={en ? 'Open Bed Coordination page' : 'Mở trang Điều phối giường'} className='absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2' />}
    </Card>
  )
}

function QueueOverviewCard({ queue, role, compact = false, showLink = true }: { queue: QueueItem[]; role: Role; compact?: boolean; showLink?: boolean }) {
  const en = useLocale() === 'en'

  const groups = [
    { key: 'esi35', label: 'ESI 3–5', count: queue.filter(q => q.esi != null && q.esi >= 3 && q.esi <= 5).length, color: '#0ea5e9' },
    { key: 'unassessed', label: en ? 'Unassessed' : 'Chưa phân loại', count: queue.filter(q => !q.esi).length, color: '#f59e0b' },
    { key: 'esi12', label: 'ESI 1–2', count: queue.filter(q => q.esi === 1 || q.esi === 2).length, color: '#f87171' }
  ]

  let offset = 0

  return (
    <Card className='flex-1 gap-0 border-0 p-3 shadow-none ring-0'>
      <CardTitle className='text-base tracking-tight'>{en ? 'Queue Overview' : 'Tổng quan hàng đợi'}</CardTitle>
      <div className={cn('flex flex-1 flex-col justify-center', compact ? 'py-1' : 'py-3')}>
        <div className={cn('relative mx-auto w-full', compact ? 'max-w-[300px]' : 'max-w-[340px]')}>
          <svg viewBox='8 10 224 124' className='w-full' role='img' aria-label={en ? `${queue.length} cases waiting in queue` : `${queue.length} ca đang chờ trong hàng đợi`}>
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
                <path data-chart-arc key={group.key} d={arc} fill='none' stroke={group.color} strokeWidth='13' strokeLinecap='round' />
              ) : null
            })}
            <text x='120' y='94' textAnchor='middle' className='fill-foreground text-4xl font-semibold'><AnimatedNumber svg value={queue.length} /></text>
            <text x='120' y='114' textAnchor='middle' className='fill-muted-foreground text-[11px]'>{en ? 'waiting' : 'ca đang chờ'}</text>
          </svg>
        </div>
        <div className='mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground'>
          {groups.map(group => (
            <span key={group.key} className='inline-flex items-center gap-1.5'>
              <span className='size-2 rounded-full' style={{ backgroundColor: group.color }} />
              {group.label} <strong className='text-foreground'><AnimatedNumber value={group.count} /></strong>
            </span>
          ))}
        </div>
      </div>
      {showLink && (
        <Link href={`/${role}/hang-doi`} className='mt-2 flex items-center justify-center gap-1 rounded-full bg-muted/60 px-3 py-2 text-xs font-medium hover:bg-muted'>
          {en ? 'View queue' : 'Xem hàng đợi'} <ChevronRight className='size-3.5' />
        </Link>
      )}
    </Card>
  )
}

function EsiDistributionCard({ metrics }: { metrics: Metrics | null }) {
  const locale = useLocale()
  const en = locale === 'en'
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
          <CardTitle className='text-base tracking-tight sm:text-lg'>{en ? 'ESI Distribution' : 'Phân bố ESI'}</CardTitle>
        </div>
        <span className='shrink-0 rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs sm:text-sm'>
          <AnimatedNumber value={activeVisits} /> {en ? 'active visits' : 'ca đang điều trị'}
        </span>
      </div>

      <div className='px-4 pb-4'>
        {/* Tóm tắt phân loại nguy cơ */}
        <div className='mb-3 grid grid-cols-2 gap-2.5'>
          <div className='rounded-2xl bg-rose-50 px-3 py-3 text-rose-700 sm:px-4 dark:bg-rose-950/20 dark:text-rose-300'>
            <p className='text-xs font-medium sm:text-sm'>{en ? 'ESI 1–2 · Critical' : 'ESI 1–2 · Nguy kịch'}</p>
            <p className='mt-1.5 flex items-baseline gap-1'><span className='text-2xl font-semibold leading-none sm:text-3xl'><AnimatedNumber value={highRiskCount} /></span><span className='text-xs sm:text-sm'>{en ? 'cases' : 'ca'}</span></p>
          </div>
          <div className='rounded-2xl bg-emerald-50 px-3 py-3 text-emerald-700 sm:px-4 dark:bg-emerald-950/20 dark:text-emerald-300'>
            <p className='text-xs font-medium sm:text-sm'>{en ? 'ESI 3–5 · Stable' : 'ESI 3–5 · Ổn định'}</p>
            <p className='mt-1.5 flex items-baseline gap-1'><span className='text-2xl font-semibold leading-none sm:text-3xl'><AnimatedNumber value={stableCount} /></span><span className='text-xs sm:text-sm'>{en ? 'cases' : 'ca'}</span></p>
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
                  <p className='text-xs font-semibold text-foreground sm:text-sm'>ESI {esi} · {config.name[locale]}</p>
                  <p className='mt-1 text-[11px] leading-relaxed text-muted-foreground sm:text-xs'>
                    <AnimatedNumber value={count} /> {en ? 'in ED' : 'ca trong ED'} · {config.subtext[locale]}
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

