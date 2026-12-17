'use client'

import { useEffect, useState } from 'react'

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  RotateCcw,
  Search,
  X
} from 'lucide-react'
import { toast } from 'sonner'

import { AppSelect } from '@/components/ui/app-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { getDispositionLabel, getStatusLabel, useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { dateTime, visitStatusTone } from './types'
import { EsiBadge, Message } from './ui'

type RecordListItem = {
  patient_id: string
  patient_code: string
  full_name: string | null
  identity_unknown: boolean
  gender: string
  date_of_birth: string | null
  age: number
  visit_id: string
  visit_code: string
  arrival_at: string
  status: string
  department: string | null
  bed_code: string | null
}

type RecordListResponse = {
  items: RecordListItem[]
  total: number
  page: number
  page_size: number
  total_pages: number
  departments: string[]
}

type VitalRecord = {
  id: string
  assessment_id: string
  heart_rate: number | null
  respiratory_rate: number | null
  systolic_bp: number | null
  diastolic_bp: number | null
  spo2: number | null
  temperature: number | null
  pain_score: number | null
  validation_status: string
  recorded_at: string
  recorded_by_name: string | null
}

type AssessmentRecord = {
  id: string
  chief_complaint: string
  medical_history: string | null
  consciousness_level: string
  symptoms: string[]
  ready_for_inference: boolean
  assessed_at: string
  assessed_by_name: string | null
  vitals: VitalRecord[]
}

type PredictionRecord = {
  id: string
  assessment_id: string
  predicted_esi: number
  confidence_score: number
  model_version: string
  predicted_at: string
}

type DecisionRecord = {
  id: string
  prediction_id: string | null
  final_esi: number
  reason: string
  decision_type: string
  decided_at: string
  decided_by_name: string | null
}

type BedAssignmentRecord = {
  bed_code: string
  zone: string
  resource_type: string
  assigned_at: string
  released_at: string | null
  assigned_by_name: string | null
}

type VisitRecord = {
  id: string
  visit_code: string
  arrival_at: string
  departed_at: string | null
  transport_mode: string
  status: string
  disposition: string | null
  chief_complaint: string
  medical_history: string | null
  department: string | null
  registered_by_name: string | null
  assessments: AssessmentRecord[]
  vital_signs: VitalRecord[]
  predictions: PredictionRecord[]
  decisions: DecisionRecord[]
  bed_assignments: BedAssignmentRecord[]
}

type PatientMedicalRecord = {
  patient: {
    id: string
    patient_code: string
    full_name: string | null
    age: number
    gender: string
    date_of_birth: string | null
    phone: string | null
    address: string | null
    identity_unknown: boolean
    created_at: string
    contacts: Array<{ name: string; phone: string; relationship_type: string }>
  }
  visits: VisitRecord[]
  scope: {
    visit_id: string | null
    date_from: string | null
    date_to: string | null
  }
}

const GENDER_LABELS: Record<string, { vi: string; en: string }> = {
  M: { vi: 'Nam', en: 'Male' },
  F: { vi: 'Nữ', en: 'Female' },
  other: { vi: 'Khác', en: 'Other' },
  unknown: { vi: 'Chưa rõ', en: 'Unknown' }
}

const TRANSPORT_LABELS: Record<string, { vi: string; en: string }> = {
  'walk-in': { vi: 'Tự đến', en: 'Walk-in' },
  ambulance: { vi: 'Xe cấp cứu', en: 'Ambulance' },
  transfer: { vi: 'Chuyển viện', en: 'Transfer' }
}

const AVPU_LABELS: Record<string, { vi: string; en: string }> = {
  alert: { vi: 'Tỉnh táo (Alert)', en: 'Alert' },
  verbal: { vi: 'Đáp ứng lời nói (Verbal)', en: 'Verbal' },
  pain: { vi: 'Đáp ứng kích thích đau (Pain)', en: 'Pain' },
  unresponsive: { vi: 'Không đáp ứng (Unresponsive)', en: 'Unresponsive' },
  unknown: { vi: 'Chưa ghi nhận', en: 'Not recorded' }
}

const DECISION_LABELS: Record<string, { vi: string; en: string }> = {
  confirmed: { vi: 'Xác nhận theo AI', en: 'Confirmed AI' },
  overridden: { vi: 'Điều chỉnh (Override)', en: 'Overridden' },
  manual: { vi: 'Đánh giá thủ công', en: 'Manual' }
}

function formatDateOnly(iso: string | null, en: boolean) {
  if (!iso) return en ? 'Not recorded' : 'Chưa ghi nhận'
  const parts = iso.split('-')

  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`

  return iso
}

export function ManagerPatientRecords() {
  const locale = useLocale()
  const en = locale === 'en'

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 15

  const [data, setData] = useState<RecordListResponse | null>(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')

  const [detailOpen, setDetailOpen] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detail, setDetail] = useState<PatientMedicalRecord | null>(null)
  const [exportingKey, setExportingKey] = useState<string | null>(null)

  const requestKey = `${page}:${pageSize}:${debouncedQuery}:${statusFilter}:${departmentFilter}:${dateFrom}:${dateTo}`
  const loading = loadedKey !== requestKey

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim())
      setPage(1)
    }, 250)

    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()

    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize)
    })

    if (debouncedQuery) params.set('q', debouncedQuery)
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (departmentFilter !== 'all') params.set('department', departmentFilter)
    if (dateFrom) params.set('date_from', dateFrom)
    if (dateTo) params.set('date_to', dateTo)

    api<RecordListResponse>(`/api/v1/manager/patient-records?${params.toString()}`, { signal: controller.signal })
      .then(response => {
        setData(response)
        setError('')
        setLoadedKey(requestKey)
      })
      .catch(err => {
        if (controller.signal.aborted) return

        setError(err instanceof Error ? err.message : (en ? 'Unable to load patient records.' : 'Không thể tải danh sách hồ sơ bệnh nhân.'))
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [dateFrom, dateTo, debouncedQuery, departmentFilter, en, page, requestKey, statusFilter])

  async function openDetail(patientId: string, visitId?: string) {
    setDetailOpen(true)
    setDetailLoading(true)
    setDetailError('')
    setDetail(null)

    try {
      const path = visitId
        ? `/api/v1/manager/patient-records/${encodeURIComponent(patientId)}/visits/${encodeURIComponent(visitId)}`
        : `/api/v1/manager/patient-records/${encodeURIComponent(patientId)}`

      const result = await api<PatientMedicalRecord>(path)

      setDetail(result)
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : (en ? 'Unable to load medical record.' : 'Không thể tải chi tiết hồ sơ bệnh nhân.'))
    } finally {
      setDetailLoading(false)
    }
  }

  async function exportPdf(patientId: string, patientCode: string, options?: { visitId?: string; useDateFilter?: boolean }) {
    const key = `${patientId}:${options?.visitId ?? 'all'}`

    setExportingKey(key)

    try {
      const params = new URLSearchParams()

      if (options?.visitId) params.set('visit_id', options.visitId)

      if (options?.useDateFilter) {
        if (dateFrom) params.set('date_from', dateFrom)
        if (dateTo) params.set('date_to', dateTo)
      }

      const qs = params.toString()
      const url = `/api/backend/api/v1/manager/patient-records/${encodeURIComponent(patientId)}/export/pdf${qs ? `?${qs}` : ''}`

      const response = await fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)

        throw new Error(body?.detail || (en ? 'Unable to export PDF.' : 'Không thể xuất hồ sơ PDF.'))
      }

      const contentType = response.headers.get('Content-Type') ?? ''

      if (!contentType.includes('application/pdf')) {
        throw new Error(en ? 'Invalid PDF response.' : 'Phản hồi PDF không hợp lệ.')
      }

      const blob = await response.blob()
      const disposition = response.headers.get('Content-Disposition') ?? ''
      const match = /filename="([^"]+)"/i.exec(disposition)
      const fallbackDate = new Date().toISOString().slice(0, 10).replaceAll('-', '')
      const filename = match?.[1] || `Medical_Record_${patientCode}_${fallbackDate}.pdf`

      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')

      anchor.href = objectUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
      toast.success(en ? 'Medical record PDF exported.' : 'Đã xuất hồ sơ bệnh án PDF.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : (en ? 'PDF export failed.' : 'Xuất hồ sơ PDF thất bại.'))
    } finally {
      setExportingKey(null)
    }
  }

  function resetFilters() {
    setQuery('')
    setDebouncedQuery('')
    setStatusFilter('all')
    setDepartmentFilter('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.total_pages ?? 1
  const hasFilters = Boolean(query || statusFilter !== 'all' || departmentFilter !== 'all' || dateFrom || dateTo)
  const notRecorded = en ? 'Not recorded' : 'Chưa ghi nhận'

  return (
    <>
      <Card className='flex h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] min-h-[460px] flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
        <div className='shrink-0 space-y-3 border-b border-border/60 bg-muted/10 px-4 py-3.5 sm:px-5'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div className='flex items-center gap-2.5'>
              <span className='flex size-8 items-center justify-center rounded-lg bg-[#0F5C6E]/10 text-[#0F5C6E]'>
                <FileText className='size-4' />
              </span>
              <div>
                <CardTitle className='text-base font-semibold tracking-tight text-foreground'>
                  {en ? 'Patient Medical Records' : 'Hồ sơ bệnh nhân'}
                </CardTitle>
              </div>
              <span className='rounded-full border border-border/70 bg-background px-2.5 py-0.5 text-xs font-semibold text-foreground'>
                {total} {en ? 'records' : 'hồ sơ'}
              </span>
            </div>
            {hasFilters && (
              <Button type='button' variant='outline' size='sm' onClick={resetFilters} className='h-8 rounded-lg text-xs'>
                <RotateCcw className='mr-1.5 size-3.5' />
                {en ? 'Clear filters' : 'Xóa bộ lọc'}
              </Button>
            )}
          </div>

          <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]'>
            <div className='relative'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={en ? 'Search patient code, name, visit code...' : 'Tìm mã BN, họ tên, mã lượt khám...'}
                aria-label={en ? 'Search patient records' : 'Tìm kiếm hồ sơ bệnh nhân'}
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

            <Input
              type='date'
              value={dateFrom}
              onChange={e => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
              aria-label={en ? 'From arrival date' : 'Từ ngày tiếp nhận'}
              className='h-9 rounded-xl bg-background text-sm'
            />

            <Input
              type='date'
              value={dateTo}
              onChange={e => {
                setDateTo(e.target.value)
                setPage(1)
              }}
              aria-label={en ? 'To arrival date' : 'Đến ngày tiếp nhận'}
              className='h-9 rounded-xl bg-background text-sm'
            />

            <AppSelect
              ariaLabel={en ? 'Filter by department' : 'Lọc theo khoa'}
              value={departmentFilter}
              triggerClassName='h-9 bg-background text-sm'
              options={[
                { value: 'all', label: en ? 'All departments' : 'Tất cả khoa / khu vực' },
                ...(data?.departments ?? []).map(dept => ({ value: dept, label: dept }))
              ]}
              onChange={val => {
                setDepartmentFilter(val)
                setPage(1)
              }}
            />

            <AppSelect
              ariaLabel={en ? 'Filter by visit status' : 'Lọc theo trạng thái'}
              value={statusFilter}
              triggerClassName='h-9 bg-background text-sm'
              options={[
                { value: 'all', label: en ? 'All statuses' : 'Tất cả trạng thái' },
                { value: 'intake', label: getStatusLabel('intake', locale) },
                { value: 'awaiting_review', label: getStatusLabel('awaiting_review', locale) },
                { value: 'in_treatment', label: getStatusLabel('in_treatment', locale) },
                { value: 'completed', label: getStatusLabel('completed', locale) }
              ]}
              onChange={val => {
                setStatusFilter(val)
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
            <div className='space-y-3 p-5' role='status' aria-label={en ? 'Loading records' : 'Đang tải hồ sơ'}>
              {[1, 2, 3, 4, 5].map(n => <Skeleton key={n} className='h-11 w-full' />)}
            </div>
          ) : (
            <Table
              containerClassName='min-h-0 flex-1 overflow-auto overscroll-contain'
              className='min-w-[920px] [&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'
            >
              <TableHeader className='sticky top-0 z-10 bg-card [&_tr]:border-b-0 [&_tr]:bg-muted/25 [&_tr:hover]:bg-muted/25 [&_th]:shadow-[inset_0_-1px_0_var(--border)]'>
                <TableRow>
                  <TableHead className='w-14 text-sm font-semibold text-foreground'>{en ? '#' : 'STT'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Patient Code' : 'Mã bệnh nhân'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Full Name' : 'Họ tên'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Sex' : 'Giới tính'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Date of Birth' : 'Ngày sinh'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Visit Code' : 'Mã lượt khám'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Arrived At' : 'Ngày tiếp nhận'}</TableHead>
                  <TableHead className='text-sm font-semibold text-foreground'>{en ? 'Status' : 'Trạng thái'}</TableHead>
                  <TableHead className='text-right text-sm font-semibold text-foreground'>{en ? 'Actions' : 'Thao tác'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow className='hover:bg-transparent'>
                    <TableCell colSpan={9} className='py-12 text-center text-sm text-muted-foreground'>
                      {en ? 'No matching patient medical records found.' : 'Không có hồ sơ bệnh nhân phù hợp.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((row, idx) => {
                    const rowKey = `${row.patient_id}:${row.visit_id}`
                    const isExporting = exportingKey === rowKey

                    const genderLabel = GENDER_LABELS[row.gender]
                      ? (en ? GENDER_LABELS[row.gender].en : GENDER_LABELS[row.gender].vi)
                      : row.gender

                    return (
                      <TableRow key={row.visit_id}>
                        <TableCell className='w-14 text-sm text-muted-foreground tabular-nums'>
                          {(page - 1) * pageSize + idx + 1}
                        </TableCell>
                        <TableCell className='font-mono text-sm font-medium text-[#0F5C6E]'>
                          {row.patient_code}
                        </TableCell>
                        <TableCell className='text-sm font-medium text-foreground'>
                          {row.identity_unknown
                            ? (en ? 'Identity unknown' : 'Chưa xác định danh tính')
                            : (row.full_name || notRecorded)}
                        </TableCell>
                        <TableCell className='text-sm text-foreground'>{genderLabel}</TableCell>
                        <TableCell className='text-sm text-foreground tabular-nums'>
                          {formatDateOnly(row.date_of_birth, en)}
                        </TableCell>
                        <TableCell className='font-mono text-xs text-muted-foreground'>{row.visit_code}</TableCell>
                        <TableCell className='text-sm text-foreground tabular-nums'>
                          {dateTime(row.arrival_at, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge className={cn('border-0', visitStatusTone[row.status])}>
                            {getStatusLabel(row.status, locale)}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-right'>
                          <div className='inline-flex items-center justify-end gap-1.5'>
                            <Button
                              type='button'
                              variant='outline'
                              size='sm'
                              onClick={() => void openDetail(row.patient_id, row.visit_id)}
                              className='h-8 rounded-lg px-2.5 text-xs'
                            >
                              <Eye className='mr-1 size-3.5' />
                              {en ? 'View' : 'Xem hồ sơ'}
                            </Button>
                            <Button
                              type='button'
                              size='sm'
                              disabled={isExporting}
                              onClick={() => void exportPdf(row.patient_id, row.patient_code, { visitId: row.visit_id })}
                              className='h-8 rounded-lg bg-[#0F5C6E] px-2.5 text-xs text-white hover:bg-[#0B4755]'
                            >
                              {isExporting ? <Loader2 className='mr-1 size-3.5 animate-spin' /> : <Download className='mr-1 size-3.5' />}
                              {en ? 'PDF' : 'Xuất PDF'}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          )}
        </div>

        <nav
          aria-label={en ? 'Patient records pagination' : 'Phân trang hồ sơ bệnh nhân'}
          className='flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-card px-4 py-2.5 sm:px-5'
        >
          <span className='text-xs text-muted-foreground'>
            {en ? `Page ${page} of ${totalPages} (${total} total)` : `Trang ${page} / ${totalPages} (${total} lượt khám)`}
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

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className='flex max-h-[88vh] max-w-4xl flex-col gap-0 overflow-hidden p-0'>
          <DialogHeader className='shrink-0 border-b border-border/60 bg-muted/10 px-6 py-4'>
            <div className='flex flex-wrap items-center justify-between gap-3 pr-8'>
              <div>
                <DialogTitle className='text-base font-semibold text-[#0F5C6E]'>
                  {en ? 'Patient Medical Record Detail' : 'Chi tiết hồ sơ bệnh án'}
                </DialogTitle>
                {detail && (
                  <p className='mt-0.5 text-xs text-muted-foreground'>
                    {detail.patient.patient_code}
                    {detail.visits[0] ? ` · ${detail.visits[0].visit_code}` : ''}
                  </p>
                )}
              </div>
              {detail && (
                <div className='flex flex-wrap items-center gap-2'>
                  {detail.visits.length === 1 && (
                    <Button
                      type='button'
                      size='sm'
                      disabled={exportingKey !== null}
                      onClick={() => void exportPdf(detail.patient.id, detail.patient.patient_code, { visitId: detail.visits[0].id })}
                      className='h-9 rounded-lg bg-[#0F5C6E] px-3 text-xs text-white hover:bg-[#0B4755]'
                    >
                      <Download className='mr-1.5 size-3.5' />
                      {en ? 'Export Visit PDF' : 'Xuất hồ sơ PDF'}
                    </Button>
                  )}
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={exportingKey !== null}
                    onClick={() => void exportPdf(detail.patient.id, detail.patient.patient_code, { useDateFilter: Boolean(dateFrom || dateTo) })}
                    className='h-9 rounded-lg px-3 text-xs'
                  >
                    <FileText className='mr-1.5 size-3.5' />
                    {en ? 'Export Full Patient PDF' : 'Xuất toàn bộ hồ sơ BN'}
                  </Button>
                </div>
              )}
            </div>
          </DialogHeader>

          <div className='min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5'>
            {detailLoading ? (
              <div className='space-y-3'>
                {[1, 2, 3, 4].map(n => <Skeleton key={n} className='h-20 w-full' />)}
              </div>
            ) : detailError ? (
              <Message text={detailError} error />
            ) : detail ? (
              <>
                {/* A. Thông tin hành chính */}
                <section className='space-y-2.5'>
                  <h3 className='border-b border-[#0F5C6E]/25 pb-1 text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                    {en ? 'A. Administrative Information' : 'A. Thông tin hành chính'}
                  </h3>
                  <dl className='grid gap-3 rounded-xl border border-border/70 bg-background p-4 text-sm sm:grid-cols-2'>
                    <InfoItem label={en ? 'Patient Code' : 'Mã bệnh nhân'} value={detail.patient.patient_code} mono />
                    <InfoItem
                      label={en ? 'Full Name' : 'Họ và tên'}
                      value={detail.patient.identity_unknown ? (en ? 'Identity unknown' : 'Chưa xác định danh tính') : (detail.patient.full_name || notRecorded)}
                    />
                    <InfoItem label={en ? 'Date of Birth' : 'Ngày sinh'} value={formatDateOnly(detail.patient.date_of_birth, en)} />
                    <InfoItem
                      label={en ? 'Biological Sex / Age' : 'Giới tính / Tuổi'}
                      value={`${GENDER_LABELS[detail.patient.gender]?.[en ? 'en' : 'vi'] ?? detail.patient.gender} · ${detail.patient.age} ${en ? 'yrs' : 'tuổi'}`}
                    />
                    <InfoItem label={en ? 'Phone' : 'Số điện thoại'} value={detail.patient.phone || notRecorded} />
                    <InfoItem
                      label={en ? 'De-identification Status' : 'Trạng thái khử định danh'}
                      value={detail.patient.identity_unknown ? (en ? 'De-identified (Unknown identity)' : 'Chưa xác định danh tính (Khử định danh)') : (en ? 'Identified' : 'Đã xác định danh tính')}
                    />
                    <div className='sm:col-span-2'>
                      <InfoItem label={en ? 'Address' : 'Địa chỉ'} value={detail.patient.address || notRecorded} />
                    </div>
                  </dl>
                </section>

                {detail.visits.length === 0 ? (
                  <p className='text-sm text-muted-foreground'>
                    {en ? 'No emergency visits recorded.' : 'Không có dữ liệu lượt cấp cứu.'}
                  </p>
                ) : (
                  detail.visits.map(visit => {
                    const latestAssessment = visit.assessments[visit.assessments.length - 1] ?? null
                    const latestPred = visit.predictions[visit.predictions.length - 1] ?? null
                    const latestDec = visit.decisions[visit.decisions.length - 1] ?? null

                    return (
                      <div key={visit.id} className='space-y-5'>
                        {/* B. Thông tin lượt cấp cứu */}
                        <section className='space-y-2.5'>
                          <h3 className='border-b border-[#0F5C6E]/25 pb-1 text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                            {en ? 'B. Emergency Visit Information' : 'B. Thông tin lượt cấp cứu'}
                          </h3>
                          <dl className='grid gap-3 rounded-xl border border-border/70 bg-background p-4 text-sm sm:grid-cols-2'>
                            <InfoItem label={en ? 'Visit Code' : 'Mã lượt cấp cứu'} value={visit.visit_code} mono />
                            <InfoItem label={en ? 'Arrived At' : 'Ngày giờ tiếp nhận'} value={dateTime(visit.arrival_at, locale)} />
                            <InfoItem
                              label={en ? 'Arrival Mode' : 'Phương thức tiếp nhận'}
                              value={TRANSPORT_LABELS[visit.transport_mode]?.[en ? 'en' : 'vi'] ?? visit.transport_mode}
                            />
                            <InfoItem label={en ? 'Visit Status' : 'Trạng thái lượt khám'} value={getStatusLabel(visit.status, locale)} />
                            <InfoItem label={en ? 'Department / Zone' : 'Khoa / Khu vực'} value={visit.department || notRecorded} />
                            <InfoItem label={en ? 'Registered By' : 'Người tiếp nhận'} value={visit.registered_by_name || notRecorded} />
                            <div className='sm:col-span-2'>
                              <InfoItem label={en ? 'Chief Complaint' : 'Lý do đến khám'} value={visit.chief_complaint || notRecorded} />
                            </div>
                          </dl>
                        </section>

                        {/* C. Sinh hiệu */}
                        <section className='space-y-2.5'>
                          <h3 className='border-b border-[#0F5C6E]/25 pb-1 text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                            {en ? 'C. Vital Signs' : 'C. Sinh hiệu'}
                          </h3>
                          {visit.vital_signs.length === 0 ? (
                            <p className='rounded-xl border border-border/70 px-4 py-3 text-sm text-muted-foreground'>
                              {en ? 'No vital signs recorded.' : 'Chưa ghi nhận sinh hiệu.'}
                            </p>
                          ) : (
                            <div className='overflow-x-auto rounded-xl border border-border/70'>
                              <Table className='[&_th]:px-3 [&_td]:px-3'>
                                <TableHeader className='bg-muted/30'>
                                  <TableRow>
                                    <TableHead className='text-xs font-semibold'>{en ? 'Recorded At' : 'Thời điểm'}</TableHead>
                                    <TableHead className='text-xs font-semibold'>{en ? 'BP (mmHg)' : 'Huyết áp'}</TableHead>
                                    <TableHead className='text-xs font-semibold'>{en ? 'HR' : 'Nhịp tim'}</TableHead>
                                    <TableHead className='text-xs font-semibold'>{en ? 'RR' : 'Nhịp thở'}</TableHead>
                                    <TableHead className='text-xs font-semibold'>{en ? 'Temp (°C)' : 'Nhiệt độ'}</TableHead>
                                    <TableHead className='text-xs font-semibold'>SpO2</TableHead>
                                    <TableHead className='text-xs font-semibold'>{en ? 'Pain' : 'Điểm đau'}</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {visit.vital_signs.map(vs => (
                                    <TableRow key={vs.id}>
                                      <TableCell className='text-xs tabular-nums'>{dateTime(vs.recorded_at, locale)}</TableCell>
                                      <TableCell className='text-xs tabular-nums'>
                                        {vs.systolic_bp != null && vs.diastolic_bp != null ? `${vs.systolic_bp}/${vs.diastolic_bp}` : notRecorded}
                                      </TableCell>
                                      <TableCell className='text-xs tabular-nums'>{vs.heart_rate ?? notRecorded}</TableCell>
                                      <TableCell className='text-xs tabular-nums'>{vs.respiratory_rate ?? notRecorded}</TableCell>
                                      <TableCell className='text-xs tabular-nums'>{vs.temperature != null ? `${vs.temperature.toFixed(1)}°C` : notRecorded}</TableCell>
                                      <TableCell className='text-xs tabular-nums'>{vs.spo2 != null ? `${vs.spo2}%` : notRecorded}</TableCell>
                                      <TableCell className='text-xs tabular-nums'>{vs.pain_score ?? notRecorded}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </section>

                        {/* D. Đánh giá cấp cứu & ESI */}
                        <section className='space-y-2.5'>
                          <h3 className='border-b border-[#0F5C6E]/25 pb-1 text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                            {en ? 'D. Emergency Assessment & ESI' : 'D. Đánh giá cấp cứu & Phân loại ESI'}
                          </h3>
                          <div className='grid gap-3 rounded-xl border border-border/70 bg-background p-4 text-sm sm:grid-cols-2'>
                            <InfoItem
                              label='AVPU'
                              value={latestAssessment ? (AVPU_LABELS[latestAssessment.consciousness_level]?.[en ? 'en' : 'vi'] ?? latestAssessment.consciousness_level) : notRecorded}
                            />
                            <InfoItem
                              label={en ? 'Symptoms' : 'Triệu chứng'}
                              value={latestAssessment && latestAssessment.symptoms.length > 0 ? latestAssessment.symptoms.join(', ') : notRecorded}
                            />
                            <div className='sm:col-span-2'>
                              <InfoItem
                                label={en ? 'Medical History' : 'Bệnh sử'}
                                value={latestAssessment?.medical_history || visit.medical_history || notRecorded}
                              />
                            </div>

                            <div className='rounded-lg border border-border/70 bg-muted/20 p-3'>
                              <p className='text-xs font-semibold text-[#0F5C6E]'>
                                {en ? 'AI ESI Prediction (Advisory Only)' : 'Kết quả AI dự đoán (Chỉ tham khảo)'}
                              </p>
                              {latestPred ? (
                                <div className='mt-2 space-y-1 text-xs'>
                                  <div className='flex items-center gap-2'>
                                    <EsiBadge value={latestPred.predicted_esi} />
                                    <span className='font-medium text-foreground'>
                                      {(latestPred.confidence_score * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                  <p className='text-muted-foreground'>Model: {latestPred.model_version}</p>
                                  <p className='text-muted-foreground'>{dateTime(latestPred.predicted_at, locale)}</p>
                                </div>
                              ) : (
                                <p className='mt-1.5 text-xs text-muted-foreground'>
                                  {en ? 'No AI prediction recorded.' : 'Chưa có dữ liệu AI dự đoán.'}
                                </p>
                              )}
                            </div>

                            <div className='rounded-lg border border-[#0F5C6E]/30 bg-[#0F5C6E]/[0.04] p-3'>
                              <p className='text-xs font-semibold text-[#0F5C6E]'>
                                {en ? 'Doctor Confirmed ESI' : 'ESI Bác sĩ xác nhận'}
                              </p>
                              {latestDec ? (
                                <div className='mt-2 space-y-1 text-xs'>
                                  <div className='flex items-center gap-2'>
                                    <EsiBadge value={latestDec.final_esi} />
                                    <span className='font-medium text-foreground'>
                                      {DECISION_LABELS[latestDec.decision_type]?.[en ? 'en' : 'vi'] ?? latestDec.decision_type}
                                    </span>
                                  </div>
                                  <p className='text-foreground'>{latestDec.reason}</p>
                                  <p className='text-muted-foreground'>
                                    {latestDec.decided_by_name || notRecorded} · {dateTime(latestDec.decided_at, locale)}
                                  </p>
                                </div>
                              ) : (
                                <p className='mt-1.5 text-xs text-muted-foreground'>
                                  {en ? 'No doctor confirmation yet.' : 'Chưa có xác nhận của bác sĩ.'}
                                </p>
                              )}
                            </div>
                          </div>
                        </section>

                        {/* E. Quá trình điều trị */}
                        <section className='space-y-2.5'>
                          <h3 className='border-b border-[#0F5C6E]/25 pb-1 text-xs font-semibold tracking-wide text-[#0F5C6E] uppercase'>
                            {en ? 'E. Treatment Process & Disposition' : 'E. Quá trình điều trị & Xử trí'}
                          </h3>
                          <dl className='grid gap-3 rounded-xl border border-border/70 bg-background p-4 text-sm sm:grid-cols-2'>
                            <InfoItem
                              label={en ? 'Disposition' : 'Kết cục (Disposition)'}
                              value={visit.disposition ? getDispositionLabel(visit.disposition, locale) : notRecorded}
                            />
                            <InfoItem
                              label={en ? 'Completed At' : 'Thời điểm hoàn tất'}
                              value={visit.departed_at ? dateTime(visit.departed_at, locale) : notRecorded}
                            />
                            <div className='sm:col-span-2'>
                              <InfoItem
                                label={en ? 'Bed Assignment History' : 'Thông tin giường ED'}
                                value={
                                  visit.bed_assignments.length > 0
                                    ? visit.bed_assignments
                                        .map(b => `${b.bed_code} (${b.zone}) · ${dateTime(b.assigned_at, locale)}${b.released_at ? ` → ${dateTime(b.released_at, locale)}` : ''}`)
                                        .join(' | ')
                                    : (en ? 'No bed assigned' : 'Chưa gán giường')
                                }
                              />
                            </div>
                          </dl>
                        </section>
                      </div>
                    )
                  })
                )}
              </>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function InfoItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className='text-xs font-medium text-muted-foreground'>{label}</dt>
      <dd className={cn('mt-0.5 text-sm font-medium text-foreground', mono && 'font-mono')}>{value}</dd>
    </div>
  )
}
