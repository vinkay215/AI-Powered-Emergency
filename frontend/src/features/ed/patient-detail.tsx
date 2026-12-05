'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import { toast } from 'sonner'
import { Stethoscope, ShieldCheck, MessageSquareText, Clock3 } from 'lucide-react'


import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Bed, Detail } from './types'
import { dateTime, dispositions } from './types'
import { Panel, EsiBadge, Message } from './ui'
import { PatientInfoCard } from './patient-info-card'
import { PatientBedCard } from './patient-bed-card'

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

const consciousnessLabels: Record<string, string> = {
  alert: 'Tỉnh',
  verbal: 'Đáp ứng lời nói',
  pain: 'Đáp ứng đau',
  unresponsive: 'Không đáp ứng'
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

export function PatientDetail({
  detail,
  beds,
  permissions,
  refresh,
  aiReady
}: {
  detail: Detail
  beds: Bed[]
  permissions: string[]
  refresh: () => Promise<void>
  aiReady: boolean
}) {
  const [busy, setBusy] = useState(false)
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

  async function action(path: string, payload?: unknown, successMessage = 'Đã lưu thay đổi thành công.') {
    setBusy(true)
    setError('')

    try {
      await api(path, { method: 'POST', body: payload ? JSON.stringify(payload) : undefined })
      toast.success('Thao tác thành công', { description: successMessage })
      await refresh()

      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Thao tác thất bại'

      if (error instanceof ApiError && error.status === 409 && message.includes('được gán')) {
        toast.error('Giường đã được gán cho bệnh nhân khác', {
          description: 'Người khác vừa hoàn tất thao tác trước bạn. Danh sách giường đã được cập nhật, vui lòng chọn giường khác.'
        })
        setError('Giường/phòng vừa chọn đã được gán cho bệnh nhân khác. Vui lòng chọn giường/phòng khác.')
        await refresh()
      } else {
        setError(message)
        if (error instanceof ApiError && error.status === 409) await refresh()
      }

      return false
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

    await action(
      `/api/v1/visits/${detail.id}/triage-assessments`,
      {
        chief_complaint: form.get('chief_complaint'),
        medical_history: form.get('medical_history') || null,
        consciousness_level: form.get('consciousness_level'),
        vital_signs: [vitals]
      },
      'Đã lưu assessment và sinh hiệu thành công.'
    )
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

  const vitalHistory = detail.assessments.flatMap(item => item.vital_signs)

  const decisionHistory = [
    ...detail.predictions.map(item => ({ id: `ai-${item.prediction_id}`, isAI: true, esi: item.predicted_esi, reason: 'Gợi ý phân loại từ mô hình AI', name: 'Hệ thống AI', employeeCode: null, at: item.predicted_at })),
    ...detail.reviews.map((item, index) => ({ id: `review-${index}`, isAI: false, esi: item.final_esi, reason: item.reason, name: item.decided_by_name || 'Chưa có thông tin người xác nhận', employeeCode: item.decided_by_employee_code, at: item.decided_at }))
  ].sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))

  return (
    <div className='grid items-start gap-3 lg:grid-cols-[300px_minmax(0,1fr)]'>
      <div className='patient-case-sidebar min-w-0 self-start'>
        <div className='patient-case-sidebar-content space-y-3'>
        <PatientInfoCard detail={detail} />
        {can('bed.assign') && <PatientBedCard key={detail.id} detail={detail} beds={beds} permissions={permissions} busy={busy} onAction={action} />}
        </div>
      </div>
      <div className='min-w-0 space-y-6'>
      <Panel
        title='Lý do đến khám'
        headerClassName='border-0 bg-transparent pb-0 sm:pb-0'
        contentClassName='space-y-4 pt-4 sm:pt-4'
      >
        <div className='flex items-start gap-3'>
          <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'>
            <Stethoscope className='size-5' aria-hidden='true' />
          </span>
          <p className='min-w-0 pt-1 text-base font-medium leading-relaxed break-words text-foreground'>{detail.chief_complaint || 'Chưa ghi nhận lý do đến khám.'}</p>
        </div>
        <div className='space-y-3 rounded-xl bg-muted/40 px-4 py-3'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <span className='flex items-center gap-2 text-xs font-medium text-muted-foreground'><ShieldCheck className='size-4' aria-hidden='true' />Phân loại ESI đã xác nhận</span>
            <EsiBadge value={detail.reviews[0]?.final_esi} />
          </div>
          {detail.reviews[0] && (
            <p className='text-xs text-muted-foreground'>
              Người xác nhận: <span className='font-medium text-foreground'>{detail.reviews[0].decided_by_name || 'Chưa có thông tin'}</span>
            </p>
          )}
          {detail.reviews[0]?.reason && (
            <div className='flex items-start gap-2 border-t border-border/50 pt-3'>
              <MessageSquareText className='mt-0.5 size-4 shrink-0 text-muted-foreground' aria-hidden='true' />
              <div className='min-w-0'>
                <p className='text-[11px] text-muted-foreground'>Ghi chú xác nhận</p>
                <p className='mt-0.5 text-sm leading-relaxed break-words text-foreground'>{detail.reviews[0].reason}</p>
              </div>
            </div>
          )}
        </div>
        {detail.disposition && <p className='text-xs text-muted-foreground'>Kết thúc lượt khám: <span className='font-medium text-foreground'>{dispositions[detail.disposition] ?? detail.disposition}</span></p>}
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
      {!completed && can('triage') && (
        <Panel
          title='Đánh giá & sinh hiệu'
          headerClassName='border-0 bg-transparent pb-0 sm:pb-0'
          contentClassName='pt-4 sm:pt-4'
        >
          <form id='triage-form' onSubmit={triage} className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <div className='space-y-2 sm:col-span-2 lg:col-span-4'>
              <Label htmlFor='triage-complaint' className='text-sm font-medium'>Lý do đến khám</Label>
              <Textarea id='triage-complaint' name='chief_complaint' rows={2} spellCheck={false} className='min-h-18 rounded-xl border-border/70 bg-muted/15 shadow-none' defaultValue={detail.chief_complaint} />
            </div>
            {vitalFields.map(([name, label, min, max]) => (
              <div className='space-y-2 rounded-xl bg-muted/30 p-3' key={name}>
                <Label className={cn('flex min-h-8 flex-wrap content-center gap-x-1 gap-y-0 text-xs leading-snug', vitalLabelColors[name])} htmlFor={name}><span>{label.split(' (')[0]}</span><span className='font-normal text-muted-foreground'>({label.split(' (')[1]}</span></Label>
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
                  className={cn('h-10 rounded-lg border-border/70 bg-card text-base shadow-none focus-visible:border-primary focus-visible:ring-primary/15', vitalInputColors[name], vitalErrors[name] && 'border-destructive/70 ring-1 ring-destructive/20')}
                />
                {vitalErrors[name] && <p className='text-destructive text-xs'>{vitalErrors[name]}</p>}
              </div>
            ))}
            <div className='space-y-2 rounded-xl bg-muted/30 p-3'>
              <Label className='flex min-h-8 items-center text-xs text-foreground' htmlFor='consciousness_level'>Ý thức <span className='font-normal text-muted-foreground'>(AVPU)</span></Label>
              <Select name='consciousness_level' defaultValue='' required>
                <SelectTrigger id='consciousness_level' className='h-10 min-h-10 w-full rounded-lg border-border/70 bg-card text-sm shadow-none focus-visible:border-primary focus-visible:ring-primary/15'>
                  <SelectValue>
                    {value =>
                      typeof value === 'string' && value
                        ? consciousnessLabels[value] ?? value
                        : 'Chọn ý thức'
                    }
                  </SelectValue>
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
              <Label htmlFor='medical_history'>Tiền sử bệnh</Label>
              <Textarea
                id='medical_history'
                name='medical_history'
                rows={2}
                spellCheck={false}
                className='min-h-18 rounded-xl border-border/70 bg-muted/15 shadow-none'
                maxLength={4000}
                defaultValue={assessment?.medical_history ?? detail.medical_history ?? ''}
              />
            </div>
          </form>
          <div className='mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-4'>
            <Button type='submit' form='triage-form' disabled={busy} className='h-10 rounded-xl px-4'>
              Lưu đánh giá
            </Button>
            {assessment && (
              <>
              <span className='order-2 w-full text-[11px] text-muted-foreground'>
                Cập nhật: {dateTime(assessment.assessed_at)}
              </span>
              {can('predict') && (
                <Button
                  disabled={
                    busy ||
                    !assessment.ready_for_inference ||
                    detail.predictions.some(p => p.assessment_id === assessment.id)
                  }
                  onClick={() => {
                    if (!aiReady) {
                      const text = 'AI chưa sẵn sàng. ESI cần được bác sĩ xác nhận thủ công.'

                      setError(text)
                      toast.error('AI chưa sẵn sàng', { description: text })

                      return
                    }

                    void action(
                      `/api/v1/triage-assessments/${assessment.id}/esi-prediction`,
                      undefined,
                      'Đã yêu cầu gợi ý ESI AI thành công. Kết quả đã được cập nhật.'
                    )
                  }}
                  className='h-10 rounded-xl px-4'
                >
                  Gợi ý ESI bằng AI
                </Button>
              )}
              <span className='order-3 w-full text-xs text-muted-foreground' role='status'>
                {assessment.ready_for_inference
                  ? 'Đủ sinh hiệu cho AI'
                  : `Cần bổ sung: ${missingVitals.length ? `cần bổ sung ${missingVitals.join(', ')}` : 'cần kiểm tra lại sinh hiệu'}. Lưu lại sau khi bổ sung.`}
              </span>
              </>
            )}
          </div>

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
      <Card className='gap-0 overflow-hidden border border-border/80 p-0 shadow-none ring-0'>
        <div className='flex items-center justify-between gap-3 px-3 py-2.5'>
          <CardTitle className='text-base tracking-tight'>Lịch sử sinh hiệu</CardTitle>
          <span className='shrink-0 rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold shadow-xs'>{vitalHistory.length} lần đo</span>
        </div>
        <div className='mx-3 mb-2.5 overflow-x-auto rounded-xl border border-border/60'>
          <Table className='[&_th]:h-10 [&_th]:px-3 [&_td]:px-3 [&_td]:py-2.5'>
            <TableHeader className='bg-muted/40'>
              <TableRow>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>Thời điểm đo</TableHead>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>HR <span className='text-[10px]'>(bpm)</span></TableHead>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>RR <span className='text-[10px]'>(/phút)</span></TableHead>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>BP <span className='text-[10px]'>(mmHg)</span></TableHead>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>SpO₂ <span className='text-[10px]'>(%)</span></TableHead>
                <TableHead className='whitespace-nowrap text-xs font-medium text-muted-foreground'>Nhiệt độ <span className='text-[10px]'>(°C)</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vitalHistory.map((vital, index) => (
                <TableRow key={`${vital.recorded_at}-${index}`} className='transition-colors hover:bg-muted/20'>
                  <TableCell className='whitespace-nowrap'>
                    <time dateTime={vital.recorded_at}>
                      <span className='block text-sm font-medium tabular-nums'>{dateTime(vital.recorded_at).split(' ')[0]}</span>
                      <span className='mt-0.5 block text-xs text-muted-foreground'>{dateTime(vital.recorded_at).split(' ').slice(1).join(' ')}</span>
                    </time>
                  </TableCell>
                  <TableCell className='text-sm font-medium tabular-nums'>{vital.heart_rate ?? '—'}</TableCell>
                  <TableCell className='text-sm font-medium tabular-nums'>{vital.respiratory_rate ?? '—'}</TableCell>
                  <TableCell className='whitespace-nowrap text-sm font-medium tabular-nums'>{vital.systolic_bp ?? '—'}/{vital.diastolic_bp ?? '—'}</TableCell>
                  <TableCell className='text-sm font-medium tabular-nums'>{vital.spo2 ?? '—'}</TableCell>
                  <TableCell className='text-sm font-medium tabular-nums'>{vital.temperature ?? '—'}</TableCell>
                </TableRow>
              ))}
              {vitalHistory.length === 0 && <TableRow><TableCell colSpan={6} className='h-24 text-center text-sm text-muted-foreground'>Chưa có dữ liệu sinh hiệu.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      </Card>
      {decisionHistory.length > 0 && (
        <Panel title='Lịch sử quyết định lâm sàng' headerClassName='border-0 bg-transparent pb-0 sm:pb-0' contentClassName='pt-4 sm:pt-4'>
          <ol>
            {decisionHistory.map((entry, index) => (
              <li key={entry.id} className='relative flex gap-3 pb-5 last:pb-0'>
                {index < decisionHistory.length - 1 && <span aria-hidden='true' className='absolute top-7 bottom-0 left-4 w-0.5 -translate-x-1/2 bg-zinc-200 dark:bg-zinc-700' />}
                <span aria-hidden='true' className='relative flex size-8 shrink-0 items-center justify-center'>
                  <span className='size-5 rounded-full border-[4px] border-zinc-300 bg-zinc-900 ring-4 ring-card dark:border-zinc-600 dark:bg-zinc-100' />
                </span>
                <div className={cn('min-w-0 flex-1 rounded-xl border px-4 py-3', entry.isAI ? 'border-violet-200/70 bg-violet-50/60 dark:border-violet-800/50 dark:bg-violet-950/20' : 'border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50')}>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <p className='text-sm font-semibold text-foreground'>{entry.isAI ? 'Gợi ý từ AI' : 'Quyết định lâm sàng'}</p>
                    <EsiBadge value={entry.esi} />
                  </div>
                  <p className='mt-1 text-xs font-medium text-foreground'>{entry.name}</p>
                  {!entry.isAI && <p className='mt-1 text-[11px] text-muted-foreground'>Mã nhân sự: <span className='inline-block rounded-md bg-background px-2 py-0.5 font-medium tabular-nums text-foreground select-text'>{entry.employeeCode || 'Chưa cập nhật'}</span></p>}
                  {entry.reason && <p className='mt-1.5 text-sm leading-relaxed break-words text-zinc-700 dark:text-zinc-300'>{entry.reason}</p>}
                  <time dateTime={entry.at} className='mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground'><Clock3 className='size-3' aria-hidden='true' />{dateTime(entry.at)}</time>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      )}
      </div>
    </div>
  )
}

