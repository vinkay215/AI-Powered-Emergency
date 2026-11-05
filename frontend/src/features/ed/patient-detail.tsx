'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { Activity, BedDouble, ClipboardCheck, Clock3, UserRound } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Bed, Detail } from './types'
import { bedZoneLabels, dateTime, dispositions, statusLabels } from './types'
import { Panel, EsiBadge, Message } from './ui'

const vitalFields = [
  ['heart_rate', 'Nhịp tim (bpm)', 0, 350],
  ['respiratory_rate', 'Nhịp thở (/phút)', 0, 120],
  ['systolic_bp', 'HA tâm thu (mmHg)', 0, 300],
  ['diastolic_bp', 'HA tâm trương (mmHg)', 0, 250],
  ['spo2', 'SpO₂ (%)', 0, 100],
  ['temperature', 'Nhiệt độ (°C)', 20, 50],
  ['pain_score', 'Đau (0–10)', 0, 10]
] as const

const vitalLabelColors: Record<string, string> = {
  heart_rate: 'text-foreground',
  respiratory_rate: 'text-foreground',
  systolic_bp: 'text-foreground',
  diastolic_bp: 'text-foreground',
  spo2: 'text-foreground',
  temperature: 'text-foreground',
  pain_score: 'text-foreground'
}

const vitalInputColors: Record<string, string> = {
  heart_rate: 'text-rose-700 dark:text-rose-300',
  respiratory_rate: 'text-sky-700 dark:text-sky-300',
  systolic_bp: 'text-orange-700 dark:text-orange-300',
  diastolic_bp: 'text-orange-700 dark:text-orange-300',
  spo2: 'text-blue-700 dark:text-blue-300',
  temperature: 'text-amber-700 dark:text-amber-300',
  pain_score: 'text-red-700 dark:text-red-300'
}

const predictionInputs = [
  { key: 'temperature_c', label: 'Nhiệt độ', unit: '°C' },
  { key: 'heart_rate_bpm', label: 'Nhịp tim', unit: 'lần/phút' },
  { key: 'respiratory_rate_bpm', label: 'Nhịp thở', unit: 'lần/phút' },
  { key: 'spo2_percent', label: 'Độ bão hòa oxy (SpO₂)', unit: '%' },
  { key: 'systolic_bp_mmhg', label: 'Huyết áp tâm thu', unit: 'mmHg' },
  { key: 'diastolic_bp_mmhg', label: 'Huyết áp tâm trương', unit: 'mmHg' },
  { key: 'pain_score', label: 'Mức độ đau', unit: '/10' },
  { key: 'chief_complaint', label: 'Lý do đến khám', unit: '' }
] as const

const complaintTerms: Record<string, string> = {
  pain: 'đau',
  chest: 'ngực',
  'chest pain': 'đau ngực',
  breath: 'hơi thở',
  'shortness of breath': 'khó thở',
  dyspnea: 'khó thở',
  ili: 'triệu chứng giống cúm',
  hypotension: 'hạ huyết áp',
  fever: 'sốt',
  cough: 'ho',
  headache: 'đau đầu',
  'abdominal pain': 'đau bụng',
  vomiting: 'nôn',
  nausea: 'buồn nôn',
  dizziness: 'chóng mặt',
  bleeding: 'chảy máu'
}

function predictionInputLabel(key: string) {
  return predictionInputs.find(input => input.key === key)?.label ?? key.replaceAll('_', ' ')
}

function factorLabel(featureName: string) {
  if (featureName.startsWith('numeric__missingindicator_')) {
    return `Không có dữ liệu ${predictionInputLabel(featureName.slice('numeric__missingindicator_'.length)).toLowerCase()}`
  }

  if (featureName.startsWith('numeric__')) {
    return predictionInputLabel(featureName.slice('numeric__'.length))
  }

  if (featureName.startsWith('text__')) {
    const term = featureName.slice('text__'.length).replaceAll('_', ' ')

    return complaintTerms[term]
      ? `Lý do đến khám có nhắc đến ${complaintTerms[term]}`
      : `Từ khóa “${term}” trong lý do đến khám`
  }

  return predictionInputLabel(featureName)
}

function vitalLabel(name: string, label: string) {
  if (!['heart_rate', 'respiratory_rate', 'systolic_bp', 'diastolic_bp'].includes(name)) return label
  const parts = label.split(' (')
  return parts.length === 2 ? <>{parts[0]}<br />({parts[1]}</> : label
}

export function PatientDetail({
  detail,
  beds,
  permissions,
  refresh
}: {
  detail: Detail
  beds: Bed[]
  permissions: string[]
  refresh: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [vitalErrors, setVitalErrors] = useState<Record<string, string>>({})
  const prediction = detail.predictions[0]
  const assessment = detail.assessments[0]
  const completed = detail.status === 'completed'
  const can = (permission: string) => permissions.includes(permission)
  const latestVitals = assessment?.vital_signs.at(-1)

  const missingVitals = vitalFields
    .filter(([name]) => name !== 'pain_score' && latestVitals?.[name] == null)
    .map(([, label]) => label)

  async function action(path: string, payload?: unknown) {
    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api(path, { method: 'POST', body: payload ? JSON.stringify(payload) : undefined })
      setMessage('Đã lưu thay đổi.')
      await refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Thao tác thất bại')
    } finally {
      setBusy(false)
    }
  }

  async function triage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    const vitals = Object.fromEntries(
      vitalFields.map(([name]) => [name, form.get(name) === '' ? null : Number(form.get(name))])
    )

    await action(`/api/v1/visits/${detail.id}/triage-assessments`, {
      chief_complaint: form.get('chief_complaint'),
      medical_history: form.get('medical_history') || null,
      consciousness_level: form.get('consciousness_level'),
      vital_signs: [vitals]
    })
  }

  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    await action(
      prediction
        ? `/api/v1/ai-predictions/${prediction.prediction_id}/clinical-review`
        : `/api/v1/visits/${detail.id}/clinical-review`,
      { final_esi: Number(form.get('final_esi')), reason: form.get('reason') }
    )
  }

  return (
    <div className='grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]'>
      <Panel title='Thông tin bệnh nhân' className='self-start lg:sticky lg:top-24'>
        <div className='space-y-4 text-sm'>
          <div>
            <p className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground'><UserRound className='size-4 text-foreground' />Họ và tên</p>
            <p className='mt-1 text-base font-semibold text-primary'>{detail.patient_name}</p>
          </div>
          <div>
            <p className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground'><ClipboardCheck className='size-4 text-foreground' />Mã bệnh nhân</p>
            <p className='text-muted-foreground mt-1 font-normal'>{detail.patient_code || 'Chưa cập nhật'}</p>
          </div>
          <div>
            <p className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground'><Activity className='size-4 text-foreground' />Trạng thái</p>
            <p className={cn(
              'mt-1 font-medium',
              detail.status === 'intake' && 'text-sky-700 dark:text-sky-300',
              detail.status === 'awaiting_review' && 'text-amber-700 dark:text-amber-300',
              detail.status === 'in_treatment' && 'text-emerald-700 dark:text-emerald-300',
              detail.status === 'completed' && 'text-muted-foreground'
            )}>{statusLabels[detail.status]}</p>
          </div>
          <div>
            <p className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground'><Clock3 className='size-4 text-foreground' />Đến lúc</p>
            <p className='text-muted-foreground mt-1 font-normal'>
              <span className='block'>{dateTime(detail.arrival_at).split(' ')[0]}</span>
              <span className='text-muted-foreground block text-sm'>{dateTime(detail.arrival_at).split(' ').slice(1).join(' ')}</span>
            </p>
          </div>
          <div>
            <p className='flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground'><BedDouble className='size-4 text-foreground' />Giường</p>
            <p className='text-muted-foreground mt-1 font-normal'>{detail.bed_code ?? 'Chưa gán'}</p>
          </div>
        </div>
      </Panel>
      <div className='min-w-0 space-y-6'>
      <Panel
        title='Lý do đến khám'
      >
        <div>
          <p className='text-red-600 dark:text-red-400'>{detail.chief_complaint}</p>
        </div>
        {detail.disposition && <p className='mt-2'>{dispositions[detail.disposition]}</p>}
        <div className='mt-4 flex flex-wrap items-center gap-3'>
          <span className='text-sm'>ESI đã xác nhận:</span>
          <EsiBadge value={detail.reviews[0]?.final_esi} />
          {detail.reviews[0] && <span className='text-muted-foreground text-sm'>{detail.reviews[0].reason}</span>}
        </div>
      </Panel>
      {error && (
        <Message
          text={
            error === 'AI_SERVICE_UNAVAILABLE'
              ? 'Hệ thống AI đang gặp trục trặc nên chưa thể dự đoán. Đánh giá và sinh hiệu đã được lưu; bác sĩ có thể phân loại thủ công hoặc thử lại sau.'
              : error === 'ASSESSMENT_NOT_READY'
                ? 'Chưa đủ dữ liệu để dự đoán. Vui lòng bổ sung các sinh hiệu bắt buộc rồi lưu đánh giá mới.'
                : error === 'AI_TIMEOUT'
                  ? 'AI xử lý quá thời gian cho phép. Chưa có kết quả dự đoán; hãy thử lại hoặc để bác sĩ phân loại thủ công.'
              : error
          }
          error
        />
      )}
      {message && <Message text={message} />}
      {!completed && can('triage') && (
        <Panel
          title='Đánh giá triage & sinh hiệu'
          description='Không tự điền giá trị sinh hiệu. Dữ liệu thiếu vẫn lưu được; AI chỉ chạy khi có đủ 6 sinh hiệu hợp lệ.'
        >
          <form id='triage-form' onSubmit={triage} className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <div className='space-y-2 sm:col-span-2 lg:col-span-4'>
              <Label htmlFor='triage-complaint'>Lý do đến khám tại lần đánh giá</Label>
              <Textarea id='triage-complaint' name='chief_complaint' defaultValue={detail.chief_complaint} />
            </div>
            {vitalFields.map(([name, label, min, max]) => (
              <div className='space-y-2' key={name}>
                <Label className={cn('block min-h-0 whitespace-normal break-words text-sm leading-tight', ['heart_rate', 'respiratory_rate', 'systolic_bp', 'diastolic_bp'].includes(name) && 'min-h-8', vitalLabelColors[name])} htmlFor={name}>{vitalLabel(name, label)}</Label>
                <Input
                  id={name}
                  name={name}
                  type='number'
                  min={min}
                  max={max}
                  step={name === 'temperature' || name === 'spo2' ? '0.1' : '1'}
                  aria-invalid={Boolean(vitalErrors[name])}
                  onChange={event => {
                    const value = event.target.value
                    const number = Number(value)
                    let validationMessage = ''

                    if (value && (number < min || number > max)) {
                      validationMessage = `Giá trị phải từ ${min} đến ${max}.`
                    }

                    setVitalErrors(current => ({ ...current, [name]: validationMessage }))
                  }}
                  className={cn('h-11 focus-visible:ring-0 focus-visible:border-input', vitalInputColors[name], vitalErrors[name] && 'border-destructive/70 ring-1 ring-destructive/20')}
                />
                {vitalErrors[name] && <p className='text-destructive text-xs'>{vitalErrors[name]}</p>}
              </div>
            ))}
            <div className='space-y-2'>
              <Label className='block min-h-0 whitespace-normal break-words text-sm leading-tight text-foreground' htmlFor='consciousness_level'>Ý thức (AVPU)</Label>
              <Select name='consciousness_level' defaultValue='' required>
                <SelectTrigger id='consciousness_level' className='h-11 min-h-11 w-full text-base focus-visible:ring-0 focus-visible:border-input'>
                  <SelectValue placeholder='Chọn quan sát thực tế' />
                </SelectTrigger>
                <SelectContent side='bottom' align='start' sideOffset={4} alignItemWithTrigger={false}>
                  <SelectItem value='alert'>Tỉnh</SelectItem>
                  <SelectItem value='verbal'>Đáp ứng lời nói</SelectItem>
                  <SelectItem value='pain'>Đáp ứng đau</SelectItem>
                  <SelectItem value='unresponsive'>Không đáp ứng</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className='space-y-2 sm:col-span-2 lg:col-span-4'>
              <Label htmlFor='medical_history'>Bệnh sử / tiền sử</Label>
              <Textarea
                id='medical_history'
                name='medical_history'
                maxLength={4000}
                defaultValue={assessment?.medical_history ?? detail.medical_history ?? ''}
              />
            </div>
          </form>
          <div className='mt-5 flex flex-wrap items-center gap-3'>
            <Button type='submit' form='triage-form' disabled={busy} className='h-11'>
              Lưu assessment và sinh hiệu
            </Button>
            {assessment && (
              <>
              <span className='text-muted-foreground text-sm'>
                Lần đánh giá mới nhất: {dateTime(assessment.assessed_at)}
              </span>
              {can('predict') && (
                <Button
                  disabled={
                    busy ||
                    !assessment.ready_for_inference ||
                    detail.predictions.some(p => p.assessment_id === assessment.id)
                  }
                  onClick={() => action(`/api/v1/triage-assessments/${assessment.id}/esi-prediction`)}
                  className='h-11'
                >
                  Yêu cầu gợi ý ESI AI
                </Button>
              )}
              <span className='text-sm'>
                {assessment.ready_for_inference
                  ? 'Đủ dữ liệu cho AI'
                  : `Chưa đủ dữ liệu cho AI: ${missingVitals.length ? `cần bổ sung ${missingVitals.join(', ')}` : 'cần kiểm tra lại sinh hiệu'}. Lưu đánh giá mới trước khi yêu cầu dự đoán.`}
              </span>
              </>
            )}
          </div>
          {assessment && !prediction && (
            <p className='text-muted-foreground mt-3 text-sm' role='status'>
              Chưa có kết quả dự đoán AI cho lượt này. Khi đủ dữ liệu, hãy yêu cầu gợi ý ESI; bác sĩ vẫn có thể đánh giá thủ công.
            </p>
          )}
        </Panel>
      )}
      {prediction && (
        <Panel
          title='Kết quả AI & giải thích'
          description='Tỷ lệ hiển thị là ước tính của mô hình nghiên cứu cho từng mức ESI, không phải khả năng đánh giá đúng về lâm sàng.'
        >
          <div className='flex flex-wrap items-center gap-4'>
            <EsiBadge value={prediction.predicted_esi} />
            <span className='text-2xl font-semibold'>{(prediction.confidence * 100).toFixed(1)}%</span>
            <span className='text-muted-foreground text-xs'>
              {prediction.model_version} · {dateTime(prediction.predicted_at)}
            </span>
          </div>
          <div className='mt-6 grid gap-3 sm:grid-cols-5'>
            {Object.entries(prediction.class_probabilities).map(([key, value]) => (
              <div key={key} className='bg-muted rounded-lg p-3'>
                <p className='text-sm uppercase'>{key.replace('_', ' ')}</p>
                <p className='mt-1 font-semibold'>{(value * 100).toFixed(1)}%</p>
                <div className='bg-background mt-2 h-2 overflow-hidden rounded'>
                  <div className='bg-primary h-full' style={{ width: `${value * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <h3 className='mt-6 font-semibold'>Vì sao AI gợi ý ESI {prediction.predicted_esi}?</h3>
          <p className='text-muted-foreground mt-1 text-sm'>
            Mỗi dữ kiện bên dưới làm mô hình nghiêng nhiều hơn hoặc ít hơn về mức ESI này. Điểm đóng góp
            của mô hình không phải tỷ lệ phần trăm, cũng không thay thế đánh giá của bác sĩ.
          </p>
          <p className='text-muted-foreground mt-2 text-xs'>
            Mô hình được đánh giá trên triệu chứng tiếng Anh; chưa xác nhận độ chính xác với tiếng Việt,
            từ viết tắt hoặc câu phủ định. Hãy đối chiếu sinh hiệu và khám lâm sàng trước khi quyết định.
          </p>
          {!prediction.xai_explanation.available ? (
            <p className='text-muted-foreground mt-3'>Chưa có giải thích chi tiết cho kết quả này.</p>
          ) : (
            <div className='mt-3 divide-y divide-border/60'>
              {prediction.xai_explanation.top_contributing_factors.map(f => (
                <div key={f.feature_name} className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-0 py-3 text-sm'>
                  <span>{factorLabel(f.feature_name)}</span>
                  <span className={f.shap_value >= 0 ? 'text-orange-600' : 'text-sky-600'}>
                    {f.shap_value === 0 ? 'Không đổi' : f.shap_value > 0 ? 'Tăng' : 'Giảm'} xu hướng chọn ESI{' '}
                    {prediction.predicted_esi}{' '}
                    <span className='font-mono tabular-nums'>({f.shap_value > 0 ? '+' : ''}{f.shap_value.toFixed(4)})</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          <details className='mt-5 text-sm' open>
            <summary className='cursor-pointer font-medium'>Xem dữ liệu AI đã dùng khi dự đoán</summary>
            <p className='text-muted-foreground mt-2'>
              Đây là dữ liệu được lưu tại thời điểm AI đưa ra gợi ý để có thể đối chiếu về sau. Nếu hồ sơ
              được cập nhật, bản ghi này không tự thay đổi.
            </p>
            <p className='text-muted-foreground mt-2 break-all'>
              Mã kiểm chứng mô hình (SHA-256): {prediction.artifact_sha256}
            </p>
            <dl className='bg-muted mt-3 grid gap-3 rounded-lg p-3 sm:grid-cols-2'>
              {predictionInputs.map(({ key, label, unit }) => {
                const value = prediction.input_snapshot[key]

                return (
                  <div key={key} className='min-w-0'>
                    <dt className='text-muted-foreground text-xs'>{label}</dt>
                    <dd className='mt-0.5 break-words font-medium'>
                      {value == null || value === '' ? 'Chưa ghi nhận' : `${value}${unit ? ` ${unit}` : ''}`}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </details>
        </Panel>
      )}
      {!completed && can('review') && (
        <Panel
          title='Bác sĩ xác nhận / điều chỉnh ESI'
          description='Quyết định lâm sàng được lưu riêng và giữ nguyên prediction AI. Khi AI lỗi, có thể ghi ESI thủ công.'
        >
          <form onSubmit={review} className='grid gap-4 sm:grid-cols-[150px_1fr_auto]'>
            <div className='space-y-2'>
              <Label htmlFor='final_esi'>ESI cuối cùng</Label>
              <select className='ed-select' id='final_esi' name='final_esi' defaultValue='' required>
                <option value='' disabled>
                  Chọn ESI
                </option>
                {[1, 2, 3, 4, 5].map(v => (
                  <option key={v} value={v}>
                    ESI {v}
                  </option>
                ))}
              </select>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='reason'>Lý do / ghi nhận đánh giá</Label>
              <Input id='reason' name='reason' required minLength={3} maxLength={2000} className='h-11' />
            </div>
            <Button className='h-11 self-end' type='submit' disabled={busy}>
              Lưu quyết định
            </Button>
          </form>
        </Panel>
      )}
      {!completed && can('bed.assign') && (
        <Panel title='Điều phối giường & kết thúc lượt khám'>
          <div className='grid gap-6 lg:grid-cols-2'>
            <form
              onSubmit={e => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const targetBed = String(form.get('bed'))

                void action(
                  `/api/v1/beds/${targetBed}/${detail.bed_code ? 'transfer' : 'assignments'}`,
                  { visit_id: detail.id }
                )
              }}
              className='space-y-3'
            >
              <Label htmlFor='bed'>{detail.bed_code ? 'Chuyển sang giường/phòng trống' : 'Giường/phòng trống'}</Label>
              <select name='bed' id='bed' className='ed-select' required>
                <option value=''>{detail.bed_code ? 'Chọn nơi chuyển đến' : 'Chọn giường/phòng'}</option>
                {beds
                  .filter(b => b.status === 'available')
                  .map(b => (
                    <option key={b.id} value={b.id}>
                      {b.bed_code} · {b.resource_type === 'room' ? 'Phòng điều trị · ' : ''}
                      {bedZoneLabels[b.zone] ?? 'Chưa rõ phân khu'}
                    </option>
                  ))}
              </select>
              <div className='flex gap-2'>
                <Button type='submit' disabled={busy}>
                  {detail.bed_code ? 'Chuyển giường' : 'Gán giường'}
                </Button>
                {detail.bed_code && (
                  <Button
                    type='button'
                    variant='outline'
                    disabled={busy}
                    onClick={() => action(`/api/v1/beds/${beds.find(b => b.visit_id === detail.id)?.id}/release`)}
                  >
                    Giải phóng giường
                  </Button>
                )}
              </div>
            </form>
            {can('visit.complete') && (
              <form
                onSubmit={e => {
                  e.preventDefault()
                  const form = new FormData(e.currentTarget)

                  void action(`/api/v1/visits/${detail.id}/complete`, { disposition: form.get('disposition') })
                }}
                className='space-y-3'
              >
                <Label htmlFor='disposition'>Phương án rời Khoa Cấp cứu</Label>
                <select name='disposition' id='disposition' className='ed-select' required>
                  <option value=''>Chọn phương án</option>
                  {Object.entries(dispositions).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <Button type='submit' variant='outline' disabled={busy}>
                  Hoàn tất lượt khám & giải phóng giường
                </Button>
              </form>
            )}
          </div>
        </Panel>
      )}
      <Panel
        title='Lịch sử sinh hiệu'
        description='Lần đo và assessment được giữ lại để truy vết, không ghi đè.'
        headerClassName='!border-border/60 !bg-muted/10 !px-4 !py-3.5 sm:!px-5'
        contentClassName='!p-0'
      >
        <Table className='[&_th]:px-4 [&_td]:px-4 sm:[&_th]:px-5 sm:[&_td]:px-5'>
          <TableHeader className='bg-muted/25'>
            <TableRow>
              <TableHead className='text-sm font-semibold text-foreground'>Thời điểm đo</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>HR</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>RR</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>BP</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>SpO₂</TableHead>
              <TableHead className='text-sm font-semibold text-foreground'>°C</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {detail.assessments
              .flatMap(a => a.vital_signs)
              .map((v, index) => (
                <TableRow key={index} className='transition-colors hover:bg-muted/20'>
                  <TableCell>{dateTime(v.recorded_at)}</TableCell>
                  <TableCell>{v.heart_rate ?? '—'}</TableCell>
                  <TableCell>{v.respiratory_rate ?? '—'}</TableCell>
                  <TableCell>
                    {v.systolic_bp ?? '—'}/{v.diastolic_bp ?? '—'}
                  </TableCell>
                  <TableCell>{v.spo2 ?? '—'}</TableCell>
                  <TableCell>{v.temperature ?? '—'}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Panel>
      {(detail.predictions.length > 0 || detail.reviews.length > 0) && (
        <Panel title='Lịch sử quyết định lâm sàng'>
          <ul className='divide-y divide-border/60'>
            {detail.predictions.map(prediction => (
              <li key={`ai-${prediction.prediction_id}`} className='border-b border-border/80 py-4 text-sm last:border-b-0'>
                <EsiBadge value={prediction.predicted_esi} />{' '}
                <span className='ml-3'>Gợi ý phân loại từ mô hình AI</span>
                <p className='text-muted-foreground mt-2'>
                  Gợi ý AI · <span className='font-medium text-foreground'>AI HỆ THỐNG</span> · {dateTime(prediction.predicted_at)}
                </p>
              </li>
            ))}
            {detail.reviews.map((r, i) => (
              <li key={`review-${i}`} className='border-b border-border/80 py-4 text-sm last:border-b-0'>
                <EsiBadge value={r.final_esi} /> <span className='ml-3'>{r.reason}</span>
                <p className='text-muted-foreground mt-2'>
                  {r.decision_type} · {r.decided_by_name} · {dateTime(r.decided_at)}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      </div>
    </div>
  )
}

