import type { Role } from '@/lib/session'
import { getLocale, type Locale } from '@/lib/i18n'

export type { Role }
export type View =
  | 'dashboard'
  | 'intake'
  | 'patients'
  | 'queue'
  | 'beds'
  | 'ai'
  | 'users'
  | 'audit'
  | 'alerts'
  | 'detail'
  | 'roles'
export type AiHealth = {
  status: string
  mode: string
  model_key: string | null
  artifact_file?: string
  report_file?: string
  load_error: string | null
  version: string
  artifact_sha256: string
  limitations: string[]
  evaluation: Record<string, number>
  features: string[]
}
export type Metrics = {
  active_visits: number
  completed_visits: number
  waiting_queue: number
  average_waiting_minutes: number
  available_beds: number
  total_beds: number
  staff_count: number
  esi_distribution: Record<string, number>
  unassessed: number
  ai: AiHealth
}
export type Visit = {
  id: string
  visit_code: string
  patient_id: string
  patient_name: string
  patient_code?: string
  chief_complaint: string
  medical_history?: string | null
  status: string
  arrival_at: string
  disposition: string | null
  ai_esi: number | null
  final_esi: number | null
  bed_code: string | null
}
export type Bed = {
  id: string
  bed_code: string
  zone: string
  resource_type: 'bed' | 'room'
  status: string
  visit_id: string | null
  visit_code: string | null
  patient_name: string | null
  patient_code: string | null
  esi: number | null
}
export const bedZoneLabels: Record<string, string> = {
  Resus: 'Hồi sức',
  Acute: 'Cấp cứu',
  Observation: 'Theo dõi'
}
export type QueueItem = {
  visit_id: string
  visit_code: string
  patient_name: string
  patient_code?: string
  esi: number | null
  esi_source: string
  queue_position: number
  waiting_minutes: number
  status: string
  bed_code?: string | null
}
export type Patient = {
  id: string
  patient_code: string
  full_name: string
  age: number
  gender: string
  identity_unknown: boolean
  phone: string | null
}
export type Vital = {
  heart_rate: number | null
  respiratory_rate: number | null
  systolic_bp: number | null
  diastolic_bp: number | null
  spo2: number | null
  temperature: number | null
  pain_score: number | null
  recorded_at: string
}
export type Assessment = {
  id: string
  chief_complaint: string
  medical_history: string | null
  consciousness_level: string
  ready_for_inference: boolean
  assessed_at: string
  vital_signs: Vital[]
}
export type Prediction = {
  prediction_id: string
  assessment_id: string
  predicted_esi: number
  confidence: number
  class_probabilities: Record<string, number>
  model_version: string
  artifact_sha256: string
  predicted_at: string
  xai_explanation: {
    available: boolean
    method?: string
    output_unit?: string
    top_contributing_factors: { feature_name: string; shap_value: number }[]
  }
  input_snapshot: Record<string, string | number | null>
}
export type Detail = Visit & {
  assessments: Assessment[]
  predictions: Prediction[]
  reviews: {
    final_esi: number
    reason: string
    decision_type: string
    decided_by: string
    decided_by_name: string
    decided_by_employee_code?: string | null
    decided_at: string
  }[]
}
export type { StaffRecord as Staff } from './staff-models'
export type Audit = {
  id: string
  action: string
  entity_id: string
  user_id: string
  user_name: string
  correlation_id: string | null
  payload: Record<string, unknown>
  created_at: string
}
export type Notice = {
  id: string
  title: string
  visit_id: string
  visit_code: string | null
  patient_name: string | null
  patient_code: string | null
  event_key: string
  esi: number | null
  reason: string | null
  status: 'active' | 'read' | 'resolved'
  is_read: boolean
  created_at: string
  updated_at: string
  read_at: string | null
  resolved_at: string | null
}

export const statusLabels: Record<string, string> = {
  intake: 'Chờ triage',
  awaiting_review: 'Chờ đánh giá',
  in_treatment: 'Đang điều trị',
  completed: 'Đã rời ED',
  available: 'Trống',
  occupied: 'Đang sử dụng',
  cleaning: 'Vệ sinh',
  reserved: 'Dự phòng'
}
export const visitStatusTone: Record<string, string> = {
  intake: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
  awaiting_review: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  in_treatment: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  completed: 'bg-muted text-muted-foreground'
}
export const bedBadgeTone = 'border-0 bg-indigo-50 text-indigo-700 tabular-nums dark:bg-indigo-950/40 dark:text-indigo-300'
export const dispositions: Record<string, string> = {
  discharged_home: 'Xuất viện (về nhà)',
  admitted: 'Nhập viện',
  transferred: 'Chuyển viện',
  left_ama: 'Tự ý bỏ về',
  deceased: 'Tử vong'
}
export const dateTime = (value: string, locale: Locale = getLocale()) =>
  new Date(value).toLocaleString(locale === 'en' ? 'en-GB' : 'vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric'
  })

const ONE_DAY_MS = 86_400_000

export function isWithinOneDay(value: string) {
  const timestamp = Date.parse(value)

  if (Number.isNaN(timestamp)) return false

  const elapsedMs = Date.now() - timestamp

  return elapsedMs >= -5_000 && elapsedMs < ONE_DAY_MS
}

/** Format recent timestamps (< 1 day) relatively; older ones fall back to full date/time. */
export function relativeDateTime(value: string, locale: Locale = getLocale()) {
  const timestamp = Date.parse(value)

  if (Number.isNaN(timestamp)) return locale === 'en' ? 'No timestamp' : 'Chưa có thời gian'

  const elapsedMs = Date.now() - timestamp

  if (elapsedMs < -5_000 || elapsedMs >= ONE_DAY_MS) return dateTime(value, locale)

  const seconds = Math.max(0, Math.floor(elapsedMs / 1000))

  if (seconds < 60) return locale === 'en' ? 'Just now' : 'Vừa xong'

  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60)

    return locale === 'en' ? `${mins} min ago` : `${mins} phút trước`
  }

  const hrs = Math.floor(seconds / 3600)

  return locale === 'en' ? `${hrs} hr ago` : `${hrs} giờ trước`
}
