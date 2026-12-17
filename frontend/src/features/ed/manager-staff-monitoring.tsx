'use client'

import { useEffect, useState } from 'react'

import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Monitor,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X
} from 'lucide-react'

import { AppSelect } from '@/components/ui/app-select'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { dateTime, relativeDateTime } from './types'
import { Message } from './ui'

type MonitoringSummary = {
  total_staff: number
  online_count: number
  reconnecting_count: number
  offline_count: number
  active_count: number
  idle_count: number
  on_duty_count: number
  off_duty_count: number
  duty_unknown_count: number
  duty_schedule_integrated: boolean
  heartbeat_interval_seconds: number
  idle_timeout_seconds: number
}

type StaffSessionItem = {
  session_id: string
  login_at: string
  expires_at: string
  logout_at: string | null
  last_heartbeat_at: string | null
  last_activity_at: string | null
  disconnected_at: string | null
  device_label: string
  session_status: string
  online_status: 'online' | 'reconnecting' | 'offline'
  activity_status: 'active' | 'idle' | 'unknown'
  duration_seconds: number
}

type StaffMonitoringRow = {
  staff_id: string
  full_name: string
  employee_code: string | null
  role: string
  department: string | null
  job_title: string | null
  account_status: string
  is_active: boolean
  avatar_present: boolean
  online_status: 'online' | 'reconnecting' | 'offline'
  activity_status: 'active' | 'idle' | 'unknown'
  duty_status: 'on_duty' | 'off_duty' | 'unknown'
  duty_info: Record<string, unknown> | null
  active_session_count: number
  login_at: string | null
  last_activity_at: string | null
  session_duration_seconds: number
}

type StaffMonitoringListResponse = {
  items: StaffMonitoringRow[]
  total: number
  page: number
  page_size: number
  total_pages: number
  departments: string[]
}

type StaffMonitoringDetail = StaffMonitoringRow & {
  active_sessions: StaffSessionItem[]
  recent_sessions: StaffSessionItem[]
}

type StaffSessionHistoryResponse = {
  staff_id: string
  full_name: string
  employee_code: string | null
  sessions: StaffSessionItem[]
}

const ROLE_LABELS: Record<string, { vi: string; en: string }> = {
  nurse: { vi: 'Điều dưỡng', en: 'Nurse' },
  doctor: { vi: 'Bác sĩ', en: 'Doctor' },
  manager: { vi: 'Quản lý khoa', en: 'Manager' },
  admin: { vi: 'Quản trị viên', en: 'Admin' },
  staff: { vi: 'Nhân viên', en: 'Staff' }
}

function formatDuration(seconds: number, en: boolean) {
  if (!seconds || seconds <= 0) return '—'

  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)

  if (hrs > 0) return en ? `${hrs}h ${mins}m` : `${hrs} giờ ${mins} phút`
  if (mins > 0) return en ? `${mins}m` : `${mins} phút`

  return en ? '< 1m' : '< 1 phút'
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function ManagerStaffMonitoring() {
  const locale = useLocale()
  const en = locale === 'en'

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const pageSize = 15

  const [summary, setSummary] = useState<MonitoringSummary | null>(null)
  const [data, setData] = useState<StaffMonitoringListResponse | null>(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')

  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detail, setDetail] = useState<StaffMonitoringDetail | null>(null)
  const [sessionHistory, setSessionHistory] = useState<StaffSessionItem[]>([])

  const requestKey = `${page}:${pageSize}:${debouncedQuery}:${statusFilter}:${roleFilter}:${departmentFilter}:${revision}`
  const loading = loadedKey === ''

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim())
      setPage(1)
    }, 250)

    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const onRefresh = () => setRevision(v => v + 1)

    window.addEventListener('app:refresh', onRefresh)

    return () => window.removeEventListener('app:refresh', onRefresh)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setRevision(v => v + 1), 30000)

    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
      status: statusFilter,
      record_audit: revision === 0 ? 'true' : 'false'
    })

    if (debouncedQuery) params.set('q', debouncedQuery)
    if (roleFilter !== 'all') params.set('role', roleFilter)
    if (departmentFilter !== 'all') params.set('department', departmentFilter)

    Promise.all([
      api<MonitoringSummary>('/api/v1/manager/staff-monitoring/summary', { signal: controller.signal }),
      api<StaffMonitoringListResponse>(`/api/v1/manager/staff-monitoring?${params.toString()}`, {
        signal: controller.signal
      })
    ])
      .then(([sumRes, listRes]) => {
        setSummary(sumRes)
        setData(listRes)
        setError('')
        setLoadedKey(requestKey)
      })
      .catch(err => {
        if (controller.signal.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : en
              ? 'Unable to load live staff monitoring.'
              : 'Không thể tải dữ liệu giám sát nhân sự.'
        )
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [debouncedQuery, departmentFilter, en, page, requestKey, revision, roleFilter, statusFilter])

  async function openStaffDetail(staffId: string) {
    setDetailOpen(true)
    setDetailLoading(true)
    setDetailError('')
    setDetail(null)
    setSessionHistory([])

    try {
      const [detailRes, historyRes] = await Promise.all([
        api<StaffMonitoringDetail>(`/api/v1/manager/staff-monitoring/${encodeURIComponent(staffId)}`),
        api<StaffSessionHistoryResponse>(`/api/v1/manager/staff-monitoring/${encodeURIComponent(staffId)}/sessions?limit=30`)
      ])

      setDetail(detailRes)
      setSessionHistory(historyRes.sessions)
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : en
            ? 'Unable to load staff activity detail.'
            : 'Không thể tải chi tiết hoạt động nhân viên.'
      )
    } finally {
      setDetailLoading(false)
    }
  }

  function resetFilters() {
    setQuery('')
    setDebouncedQuery('')
    setStatusFilter('all')
    setRoleFilter('all')
    setDepartmentFilter('all')
    setPage(1)
  }

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.total_pages ?? 1
  const totalStaff = summary?.total_staff ?? 0
  const hasFilters = Boolean(query || statusFilter !== 'all' || roleFilter !== 'all' || departmentFilter !== 'all')

  const kpiCards = [
    {
      key: 'total',
      label: en ? 'Total Staff' : 'Tổng nhân sự',
      value: summary?.total_staff ?? 0,
      pct: 100,
      sub: en ? 'Active accounts' : 'Tài khoản đang kích hoạt',
      Icon: Users
    },
    {
      key: 'online',
      label: en ? 'Online Now' : 'Đang online',
      value: summary?.online_count ?? 0,
      pct: totalStaff ? Math.round(((summary?.online_count ?? 0) / totalStaff) * 100) : 0,
      sub:
        (summary?.reconnecting_count ?? 0) > 0
          ? en
            ? `${summary?.reconnecting_count} reconnecting`
            : `${summary?.reconnecting_count} đang kết nối lại`
          : en
            ? 'Valid session & heartbeat'
            : 'Phiên hợp lệ & có heartbeat',
      Icon: Radio
    },
    {
      key: 'active',
      label: en ? 'Active' : 'Đang hoạt động',
      value: summary?.active_count ?? 0,
      pct: totalStaff ? Math.round(((summary?.active_count ?? 0) / totalStaff) * 100) : 0,
      sub: en ? 'Recent interaction' : 'Có tương tác gần đây',
      Icon: Activity
    },
    {
      key: 'idle',
      label: en ? 'Idle' : 'Không hoạt động',
      value: summary?.idle_count ?? 0,
      pct: totalStaff ? Math.round(((summary?.idle_count ?? 0) / totalStaff) * 100) : 0,
      sub: en ? 'Signed in, no recent input' : 'Đang đăng nhập, tạm ngưng',
      Icon: Clock
    },
    {
      key: 'duty',
      label: en ? 'On Duty' : 'Đang trực',
      value: summary?.duty_schedule_integrated ? (summary?.on_duty_count ?? 0) : null,
      pct: summary?.duty_schedule_integrated && totalStaff ? Math.round(((summary?.on_duty_count ?? 0) / totalStaff) * 100) : 0,
      sub: summary?.duty_schedule_integrated
        ? en
          ? 'Active shift schedule'
          : 'Theo lịch trực thực tế'
        : en
          ? 'Duty schedule not integrated'
          : 'Chưa tích hợp lịch trực',
      Icon: UserCheck
    }
  ]

  return (
    <div className='flex flex-col gap-3 lg:h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] lg:min-h-[480px] lg:overflow-hidden'>
      {/* 5 Hospital KPI Cards (MedCore-inspired clean medical style) */}
      <div className='grid shrink-0 gap-3 sm:grid-cols-2 lg:grid-cols-5'>
        {kpiCards.map(({ key, label, value, pct, sub, Icon }) => {
          const radius = 18
          const circumference = 2 * Math.PI * radius
          const dashOffset = circumference - (Math.min(100, Math.max(0, pct)) / 100) * circumference

          return (
            <Card key={key} className='flex flex-col justify-between gap-2 rounded-[14px] border border-border/80 bg-card px-4 py-3 shadow-none ring-0'>
              <div className='flex items-start justify-between gap-2'>
                <div className='min-w-0'>
                  <div className='flex items-center gap-1.5'>
                    <span className='flex size-6 shrink-0 items-center justify-center rounded-md bg-[#0F5C6E]/10 text-[#0F5C6E]'>
                      <Icon className='size-3.5' />
                    </span>
                    <span className='truncate text-xs font-medium text-muted-foreground'>{label}</span>
                  </div>
                  <p className='mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums'>
                    {value === null ? '—' : value}
                  </p>
                </div>
                <div className='relative flex size-11 shrink-0 items-center justify-center'>
                  <svg className='size-11 -rotate-90' viewBox='0 0 44 44' aria-hidden='true'>
                    <circle cx='22' cy='22' r={radius} fill='none' stroke='currentColor' strokeWidth='4' className='text-muted/60' />
                    <circle
                      cx='22'
                      cy='22'
                      r={radius}
                      fill='none'
                      stroke='#0F5C6E'
                      strokeWidth='4'
                      strokeLinecap='round'
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                    />
                  </svg>
                  <span className='absolute text-[10px] font-semibold text-[#0F5C6E] tabular-nums'>
                    {value === null ? 'N/A' : `${pct}%`}
                  </span>
                </div>
              </div>
              <p className='truncate text-[11px] text-muted-foreground' title={sub}>
                {sub}
              </p>
            </Card>
          )
        })}
      </div>

      {/* Main Staff Monitoring Table Card */}
      <Card className='flex min-h-0 flex-1 flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
        <div className='shrink-0 space-y-3 border-b border-border/60 bg-muted/10 px-4 py-3.5 sm:px-5'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div className='flex items-center gap-2.5'>
              <span className='flex size-8 items-center justify-center rounded-lg bg-[#0F5C6E]/10 text-[#0F5C6E]'>
                <Monitor className='size-4' />
              </span>
              <CardTitle className='text-base font-semibold tracking-tight text-foreground'>
                {en ? 'Live Staff Monitoring' : 'Giám sát nhân sự trực tuyến'}
              </CardTitle>
              <span className='rounded-full border border-border/70 bg-background px-2.5 py-0.5 text-xs font-semibold text-foreground'>
                {total} {en ? 'staff' : 'nhân sự'}
              </span>
            </div>
            <div className='flex items-center gap-2'>
              <span className='inline-flex items-center gap-1.5 rounded-full border border-[#0F5C6E]/25 bg-[#0F5C6E]/5 px-2.5 py-1 text-xs font-medium text-[#0F5C6E]'>
                <span className='size-2 rounded-full bg-[#0F5C6E]' />
                {en ? 'Realtime · 30s heartbeat' : 'Trực tuyến · Heartbeat 30 giây'}
              </span>
              {hasFilters && (
                <Button type='button' variant='outline' size='sm' onClick={resetFilters} className='h-8 rounded-lg text-xs'>
                  <RotateCcw className='mr-1.5 size-3.5' />
                  {en ? 'Clear filters' : 'Xóa lọc'}
                </Button>
              )}
            </div>
          </div>

          <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]'>
            <div className='relative'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={en ? 'Search by name or staff ID...' : 'Tìm theo họ tên hoặc mã nhân viên...'}
                aria-label={en ? 'Search staff' : 'Tìm kiếm nhân sự'}
                className='h-9 rounded-xl bg-background pr-8 pl-9 text-sm'
              />
              {query && (
                <button
                  type='button'
                  onClick={() => setQuery('')}
                  aria-label={en ? 'Clear search' : 'Xóa tìm kiếm'}
                  className='absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <X className='size-3.5' />
                </button>
              )}
            </div>

            <AppSelect
              ariaLabel={en ? 'Filter by monitoring status' : 'Lọc theo trạng thái'}
              value={statusFilter}
              triggerClassName='h-9 bg-background text-sm'
              options={[
                { value: 'all', label: en ? 'All staff' : 'Tất cả nhân viên' },
                { value: 'online', label: en ? 'Online' : 'Đang online' },
                { value: 'offline', label: en ? 'Offline' : 'Đang offline' },
                { value: 'active', label: en ? 'Active' : 'Đang hoạt động' },
                { value: 'idle', label: en ? 'Idle' : 'Không hoạt động' },
                { value: 'on_duty', label: en ? 'On Duty' : 'Đang trực' },
                { value: 'off_duty', label: en ? 'Off Duty' : 'Đã kết thúc ca' }
              ]}
              onChange={val => {
                setStatusFilter(val)
                setPage(1)
              }}
            />

            <AppSelect
              ariaLabel={en ? 'Filter by role' : 'Lọc theo chức vụ'}
              value={roleFilter}
              triggerClassName='h-9 bg-background text-sm'
              options={[
                { value: 'all', label: en ? 'All roles' : 'Tất cả chức vụ' },
                { value: 'doctor', label: en ? 'Doctor' : 'Bác sĩ' },
                { value: 'nurse', label: en ? 'Nurse' : 'Điều dưỡng' },
                { value: 'manager', label: en ? 'Manager' : 'Quản lý khoa' },
                { value: 'admin', label: en ? 'Admin' : 'Quản trị viên' }
              ]}
              onChange={val => {
                setRoleFilter(val)
                setPage(1)
              }}
            />

            <AppSelect
              ariaLabel={en ? 'Filter by department' : 'Lọc theo khoa phòng'}
              value={departmentFilter}
              triggerClassName='h-9 bg-background text-sm'
              options={[
                { value: 'all', label: en ? 'All departments' : 'Tất cả khoa phòng' },
                ...(data?.departments ?? []).map(dept => ({ value: dept, label: dept }))
              ]}
              onChange={val => {
                setDepartmentFilter(val)
                setPage(1)
              }}
            />
          </div>
        </div>

        {error && (
          <div className='shrink-0 px-4 pt-3 sm:px-5'>
            <Message text={error} error />
          </div>
        )}

        <div className='flex min-h-0 flex-1 flex-col overflow-hidden'>
          {loading ? (
            <div className='space-y-3 p-5' role='status' aria-label={en ? 'Loading staff' : 'Đang tải nhân sự'}>
              {[1, 2, 3, 4, 5].map(n => <Skeleton key={n} className='h-11 w-full' />)}
            </div>
          ) : (
            <Table
              containerClassName='min-h-0 flex-1 overflow-auto overscroll-contain'
              className='min-w-[1180px] [&_th]:px-3.5 [&_td]:px-3.5'
            >
              <TableHeader className='sticky top-0 z-10 bg-card [&_tr]:border-b-0 [&_tr]:bg-muted/25 [&_tr:hover]:bg-muted/25 [&_th]:shadow-[inset_0_-1px_0_var(--border)]'>
                <TableRow>
                  <TableHead className='w-12 text-sm font-semibold text-foreground'>{en ? '#' : 'STT'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Staff' : 'Nhân viên'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Staff ID' : 'Mã nhân viên'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Role' : 'Chức vụ'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Department' : 'Khoa phòng'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Online' : 'Trạng thái online'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Activity' : 'Hoạt động'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Duty' : 'Ca trực'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Signed In' : 'Đăng nhập lúc'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Last Activity' : 'Hoạt động gần nhất'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Duration' : 'Thời gian online'}</TableHead>
                  <TableHead className='text-right text-sm font-semibold text-foreground'>{en ? 'Action' : 'Thao tác'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow className='hover:bg-transparent'>
                    <TableCell colSpan={12} className='py-12 text-center text-sm text-muted-foreground'>
                      {en ? 'No matching staff found.' : 'Không có nhân sự phù hợp.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((row, idx) => (
                    <TableRow key={row.staff_id}>
                      <TableCell className='w-12 text-sm text-muted-foreground tabular-nums'>
                        {(page - 1) * pageSize + idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className='flex items-center gap-2.5'>
                          <Avatar className='size-8 border border-border/70'>
                            {row.avatar_present && (
                              <AvatarImage src={`/api/backend/api/v1/users/${row.staff_id}/avatar`} alt={row.full_name} />
                            )}
                            <AvatarFallback className='bg-[#0F5C6E]/10 text-xs font-semibold text-[#0F5C6E]'>
                              {initials(row.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className='min-w-0'>
                            <p className='truncate text-sm font-medium text-foreground'>{row.full_name}</p>
                            {row.active_session_count > 1 && (
                              <p className='text-[11px] font-medium text-[#0F5C6E]'>
                                {row.active_session_count} {en ? 'active sessions' : 'phiên đang mở'}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className='font-mono text-xs text-muted-foreground'>
                        {row.employee_code || '—'}
                      </TableCell>
                      <TableCell className='text-sm text-foreground'>
                        {ROLE_LABELS[row.role]?.[en ? 'en' : 'vi'] ?? row.role}
                      </TableCell>
                      <TableCell className='text-sm text-foreground'>
                        {row.department || (en ? 'Unassigned' : 'Chưa gán')}
                      </TableCell>
                      <TableCell>
                        <OnlineBadge status={row.online_status} en={en} />
                      </TableCell>
                      <TableCell>
                        <ActivityBadge status={row.activity_status} en={en} />
                      </TableCell>
                      <TableCell>
                        <DutyBadge status={row.duty_status} en={en} />
                      </TableCell>
                      <TableCell className='text-xs text-foreground tabular-nums'>
                        {row.login_at ? dateTime(row.login_at, locale) : '—'}
                      </TableCell>
                      <TableCell className='text-xs text-muted-foreground tabular-nums' title={row.last_activity_at ? dateTime(row.last_activity_at, locale) : undefined}>
                        {row.last_activity_at ? relativeDateTime(row.last_activity_at, locale) : '—'}
                      </TableCell>
                      <TableCell className='text-xs font-medium text-foreground tabular-nums'>
                        {row.online_status === 'offline' ? '—' : formatDuration(row.session_duration_seconds, en)}
                      </TableCell>
                      <TableCell className='text-right'>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          onClick={() => void openStaffDetail(row.staff_id)}
                          className='h-8 rounded-lg px-2.5 text-xs'
                        >
                          <Eye className='mr-1 size-3.5' />
                          {en ? 'Details' : 'Xem chi tiết'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>

        <nav
          aria-label={en ? 'Staff monitoring pagination' : 'Phân trang giám sát nhân sự'}
          className='flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-card px-4 py-2.5 sm:px-5'
        >
          <span className='text-xs text-muted-foreground'>
            {en ? `Page ${page} of ${totalPages} (${total} staff)` : `Trang ${page} / ${totalPages} (${total} nhân sự)`}
          </span>
          <div className='flex items-center gap-1.5'>
            <Button
              type='button'
              variant='outline'
              size='icon'
              disabled={loading || page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              aria-label={en ? 'Previous page' : 'Trang trước'}
              className='h-9 w-14 rounded-2xl border-border/70'
            >
              <ChevronLeft className='size-4' />
            </Button>
            <Button
              type='button'
              variant='outline'
              size='icon'
              aria-current='page'
              className='h-9 w-11 rounded-2xl border-foreground bg-foreground text-sm text-background hover:bg-foreground/90 hover:text-background'
            >
              {page}
            </Button>
            <Button
              type='button'
              variant='outline'
              size='icon'
              disabled={loading || page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              aria-label={en ? 'Next page' : 'Trang tiếp'}
              className='h-9 w-14 rounded-2xl border-border/70'
            >
              <ChevronRight className='size-4' />
            </Button>
          </div>
        </nav>
      </Card>

      {/* Staff Activity Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className='flex max-h-[88vh] max-w-3xl flex-col gap-0 overflow-hidden p-0'>
          <DialogHeader className='shrink-0 border-b border-border/60 bg-muted/10 px-6 py-4'>
            <DialogTitle className='flex items-center gap-2 text-base font-semibold text-[#0F5C6E]'>
              <ShieldCheck className='size-4' />
              {en ? 'Staff Activity & Session Details' : 'Chi tiết hoạt động nhân viên'}
            </DialogTitle>
          </DialogHeader>

          <div className='min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5'>
            {detailLoading ? (
              <div className='space-y-3'>
                {[1, 2, 3].map(n => <Skeleton key={n} className='h-20 w-full' />)}
              </div>
            ) : detailError ? (
              <Message text={detailError} error />
            ) : detail ? (
              <>
                <section className='rounded-xl border border-border/70 bg-background p-4'>
                  <div className='flex flex-wrap items-center justify-between gap-3'>
                    <div className='flex items-center gap-3'>
                      <Avatar className='size-11 border border-border/70'>
                        {detail.avatar_present && (
                          <AvatarImage src={`/api/backend/api/v1/users/${detail.staff_id}/avatar`} alt={detail.full_name} />
                        )}
                        <AvatarFallback className='bg-[#0F5C6E]/10 text-sm font-semibold text-[#0F5C6E]'>
                          {initials(detail.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className='text-base font-semibold text-foreground'>{detail.full_name}</h3>
                        <p className='text-xs text-muted-foreground'>
                          {detail.employee_code || '—'} · {ROLE_LABELS[detail.role]?.[en ? 'en' : 'vi'] ?? detail.role}
                          {detail.department ? ` · ${detail.department}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className='flex flex-wrap items-center gap-1.5'>
                      <OnlineBadge status={detail.online_status} en={en} />
                      <ActivityBadge status={detail.activity_status} en={en} />
                      <DutyBadge status={detail.duty_status} en={en} />
                    </div>
                  </div>

                  <dl className='mt-4 grid gap-3 border-t border-border/60 pt-3 text-sm sm:grid-cols-2'>
                    <MetaRow label={en ? 'Account Status' : 'Trạng thái tài khoản'} value={detail.account_status} />
                    <MetaRow label={en ? 'Active Sessions' : 'Số phiên đang hoạt động'} value={String(detail.active_session_count)} />
                    <MetaRow label={en ? 'Latest Login' : 'Thời điểm đăng nhập'} value={detail.login_at ? dateTime(detail.login_at, locale) : '—'} />
                    <MetaRow label={en ? 'Last Activity' : 'Hoạt động gần nhất'} value={detail.last_activity_at ? dateTime(detail.last_activity_at, locale) : '—'} />
                    <MetaRow label={en ? 'Current Session Duration' : 'Thời lượng phiên hiện tại'} value={detail.online_status === 'offline' ? '—' : formatDuration(detail.session_duration_seconds, en)} />
                    <MetaRow label={en ? 'Duty Schedule' : 'Thông tin ca trực'} value={detail.duty_info ? JSON.stringify(detail.duty_info) : (en ? 'Unknown (schedule not integrated)' : 'Chưa tích hợp lịch trực')} />
                  </dl>
                </section>

                {/* Active Sessions (Multi-device) */}
                <section className='space-y-2'>
                  <h4 className='text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                    {en ? `Active Sessions (${detail.active_sessions.length})` : `Phiên đăng nhập đang hoạt động (${detail.active_sessions.length})`}
                  </h4>
                  {detail.active_sessions.length === 0 ? (
                    <p className='rounded-xl border border-border/70 px-4 py-3 text-sm text-muted-foreground'>
                      {en ? 'No active sessions.' : 'Không có phiên đăng nhập đang hoạt động.'}
                    </p>
                  ) : (
                    <div className='space-y-2'>
                      {detail.active_sessions.map(sess => (
                        <div key={sess.session_id} className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/15 px-4 py-3 text-xs'>
                          <div className='space-y-0.5'>
                            <p className='font-semibold text-foreground'>{sess.device_label}</p>
                            <p className='text-muted-foreground'>
                              {en ? 'Signed in:' : 'Đăng nhập:'} {dateTime(sess.login_at, locale)}
                              {sess.last_heartbeat_at ? ` · Heartbeat: ${relativeDateTime(sess.last_heartbeat_at, locale)}` : ''}
                            </p>
                          </div>
                          <div className='flex items-center gap-1.5'>
                            <OnlineBadge status={sess.online_status} en={en} />
                            <ActivityBadge status={sess.activity_status} en={en} />
                            <span className='font-medium text-foreground tabular-nums'>
                              {formatDuration(sess.duration_seconds, en)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Login / Logout History */}
                <section className='space-y-2'>
                  <h4 className='text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                    {en ? 'Login & Logout History' : 'Lịch sử đăng nhập và đăng xuất'}
                  </h4>
                  {sessionHistory.length === 0 ? (
                    <p className='rounded-xl border border-border/70 px-4 py-3 text-sm text-muted-foreground'>
                      {en ? 'No session history recorded.' : 'Chưa có lịch sử phiên đăng nhập.'}
                    </p>
                  ) : (
                    <div className='overflow-x-auto rounded-xl border border-border/70'>
                      <Table className='[&_th]:px-3 [&_td]:px-3'>
                        <TableHeader className='bg-muted/30'>
                          <TableRow>
                            <TableHead className='text-xs font-semibold'>{en ? 'Device' : 'Thiết bị'}</TableHead>
                            <TableHead className='text-xs font-semibold'>{en ? 'Login' : 'Đăng nhập'}</TableHead>
                            <TableHead className='text-xs font-semibold'>{en ? 'Logout / End' : 'Đăng xuất'}</TableHead>
                            <TableHead className='text-xs font-semibold'>{en ? 'Status' : 'Trạng thái'}</TableHead>
                            <TableHead className='text-xs font-semibold'>{en ? 'Duration' : 'Thời lượng'}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {sessionHistory.map(sess => (
                            <TableRow key={sess.session_id}>
                              <TableCell className='text-xs text-foreground'>{sess.device_label}</TableCell>
                              <TableCell className='text-xs tabular-nums'>{dateTime(sess.login_at, locale)}</TableCell>
                              <TableCell className='text-xs tabular-nums'>
                                {sess.logout_at ? dateTime(sess.logout_at, locale) : '—'}
                              </TableCell>
                              <TableCell>
                                <OnlineBadge status={sess.online_status} en={en} />
                              </TableCell>
                              <TableCell className='text-xs tabular-nums'>
                                {formatDuration(sess.duration_seconds, en)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function OnlineBadge({ status, en }: { status: 'online' | 'reconnecting' | 'offline'; en: boolean }) {
  const tone =
    status === 'online'
      ? 'bg-[#0F5C6E]/12 text-[#0F5C6E]'
      : status === 'reconnecting'
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
        : 'bg-muted text-muted-foreground'

  const label =
    status === 'online'
      ? 'Online'
      : status === 'reconnecting'
        ? en
          ? 'Reconnecting'
          : 'Đang kết nối lại'
        : 'Offline'

  return (
    <Badge className={cn('gap-1.5 border-0 font-medium', tone)}>
      <span
        className={cn(
          'size-1.5 rounded-full',
          status === 'online' ? 'bg-[#0F5C6E]' : status === 'reconnecting' ? 'bg-amber-500' : 'bg-muted-foreground/50'
        )}
      />
      {label}
    </Badge>
  )
}

function ActivityBadge({ status, en }: { status: 'active' | 'idle' | 'unknown'; en: boolean }) {
  const tone =
    status === 'active'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
      : status === 'idle'
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
        : 'bg-muted text-muted-foreground'

  const label =
    status === 'active'
      ? en
        ? 'Active'
        : 'Hoạt động'
      : status === 'idle'
        ? en
          ? 'Idle'
          : 'Không hoạt động'
        : en
          ? 'Unknown'
          : 'Chưa rõ'

  return <Badge className={cn('border-0 font-medium', tone)}>{label}</Badge>
}

function DutyBadge({ status, en }: { status: 'on_duty' | 'off_duty' | 'unknown'; en: boolean }) {
  const tone =
    status === 'on_duty'
      ? 'bg-[#0F5C6E]/12 text-[#0F5C6E]'
      : status === 'off_duty'
        ? 'bg-muted text-foreground'
        : 'bg-muted text-muted-foreground'

  const label =
    status === 'on_duty'
      ? en
        ? 'On Duty'
        : 'Đang trực'
      : status === 'off_duty'
        ? en
          ? 'Off Duty'
          : 'Kết thúc ca'
        : en
          ? 'Unknown'
          : 'Chưa rõ'

  return <Badge className={cn('border-0 font-medium', tone)}>{label}</Badge>
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className='mt-0.5 text-sm font-medium text-foreground'>{value}</dd>
    </div>
  )
}
