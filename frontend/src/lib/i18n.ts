'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'

export type Locale = 'vi' | 'en'

const storageKey = 'triageflow:locale:v1'
const changeEvent = 'triageflow:locale-change'
let current: Locale = 'vi'

function normalizeLocale(value: string | null): Locale | null {
  if (value === 'en' || value === 'english') return 'en'
  if (value === 'vi' || value === 'vietnamese') return 'vi'

  return null
}

export function getLocale(): Locale {
  if (typeof window === 'undefined') return 'vi'

  try {
    const saved = normalizeLocale(window.localStorage.getItem(storageKey))

    if (saved) current = saved
  } catch {
    // Keep the in-memory preference when browser storage is unavailable.
  }

  return current
}

export function getServerLocale(): Locale {
  return 'vi'
}

export function subscribeLocale(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) {
      current = normalizeLocale(event.newValue) ?? 'vi'
      callback()
    }
  }

  window.addEventListener('storage', onStorage)
  window.addEventListener(changeEvent, callback)

  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(changeEvent, callback)
  }
}

export function setLocale(value: Locale) {
  current = value

  if (typeof document !== 'undefined') {
    document.documentElement.lang = value
  }

  try {
    window.localStorage.setItem(storageKey, value)
  } catch {
    // The preference still applies for this session.
  }

  window.dispatchEvent(new Event(changeEvent))
}

export function useLocale(): Locale {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getServerLocale)

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = locale
  }, [locale])

  return locale
}

export function usePick() {
  const locale = useLocale()

  return useCallback(<T,>(vi: T, en: T): T => (locale === 'en' ? en : vi), [locale])
}

export function pickText<T>(locale: Locale, vi: T, en: T): T {
  return locale === 'en' ? en : vi
}

const statusLabelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    intake: 'Chờ triage',
    awaiting_review: 'Chờ đánh giá',
    in_treatment: 'Đang điều trị',
    completed: 'Đã rời ED',
    available: 'Trống',
    occupied: 'Đang sử dụng',
    cleaning: 'Vệ sinh',
    reserved: 'Dự phòng'
  },
  en: {
    intake: 'Awaiting triage',
    awaiting_review: 'Awaiting review',
    in_treatment: 'In treatment',
    completed: 'Discharged',
    available: 'Available',
    occupied: 'Occupied',
    cleaning: 'Cleaning',
    reserved: 'Reserved'
  }
}

export function getStatusLabel(status: string, locale: Locale = getLocale()): string {
  return statusLabelsByLocale[locale][status] ?? status
}

const dispositionsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    discharged_home: 'Xuất viện (về nhà)',
    admitted: 'Nhập viện',
    transferred: 'Chuyển viện',
    left_ama: 'Tự ý bỏ về',
    deceased: 'Tử vong'
  },
  en: {
    discharged_home: 'Discharged home',
    admitted: 'Admitted',
    transferred: 'Transferred',
    left_ama: 'Left AMA',
    deceased: 'Deceased'
  }
}

export function getDispositionLabel(disposition: string, locale: Locale = getLocale()): string {
  return dispositionsByLocale[locale][disposition] ?? (locale === 'en' ? 'Completed' : 'Đã hoàn tất')
}

const bedZonesByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    Resus: 'Hồi sức',
    Acute: 'Cấp cứu',
    Observation: 'Theo dõi'
  },
  en: {
    Resus: 'Resuscitation',
    Acute: 'Acute',
    Observation: 'Observation'
  }
}

export function getBedZoneLabel(zone: string, locale: Locale = getLocale()): string {
  return bedZonesByLocale[locale][zone] ?? zone
}

const roleLabelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    nurse: 'Điều dưỡng',
    doctor: 'Bác sĩ',
    manager: 'Quản lý khoa',
    admin: 'Quản trị viên',
    staff: 'Nhân viên'
  },
  en: {
    nurse: 'Nurse',
    doctor: 'Doctor',
    manager: 'Department Manager',
    admin: 'Administrator',
    staff: 'Staff'
  }
}

export function getRoleLabel(role: string, locale: Locale = getLocale()): string {
  return roleLabelsByLocale[locale][role] ?? role
}

const accountLabelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    active: 'Hoạt động',
    locked: 'Tạm khóa',
    pending: 'Chưa kích hoạt'
  },
  en: {
    active: 'Active',
    locked: 'Locked',
    pending: 'Pending'
  }
}

export function getAccountLabel(status: string, locale: Locale = getLocale()): string {
  return accountLabelsByLocale[locale][status] ?? status
}

const employmentLabelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    working: 'Đang công tác',
    leave: 'Tạm nghỉ',
    departed: 'Đã nghỉ việc'
  },
  en: {
    working: 'Active duty',
    leave: 'On leave',
    departed: 'Departed'
  }
}

export function getEmploymentLabel(status: string, locale: Locale = getLocale()): string {
  return employmentLabelsByLocale[locale][status] ?? status
}

const stageContentByLocale: Record<Locale, Record<string, { label: string; description: string; tag: string }>> = {
  vi: {
    'dang-tiep-nhan': {
      label: 'Đang tiếp nhận',
      description: 'Đã tạo lượt cấp cứu, đang chờ nhập sinh hiệu và phân loại.',
      tag: 'Chờ sinh hiệu'
    },
    'cho-danh-gia': {
      label: 'Chờ đánh giá',
      description: 'Đã có đánh giá ban đầu, đang chờ xác nhận lâm sàng.',
      tag: 'Chờ xác nhận'
    },
    'dang-dieu-tri': {
      label: 'Đang điều trị',
      description: 'Các lượt cấp cứu đang được theo dõi và điều trị.',
      tag: 'Đang theo dõi'
    },
    'da-roi-ed': {
      label: 'Đã rời ED',
      description: 'Các lượt cấp cứu đã hoàn tất và có kết quả rời khoa.',
      tag: 'Hoàn tất'
    }
  },
  en: {
    'dang-tiep-nhan': {
      label: 'In Intake',
      description: 'Visit created, awaiting vitals entry and triage assessment.',
      tag: 'Awaiting vitals'
    },
    'cho-danh-gia': {
      label: 'Awaiting Review',
      description: 'Initial assessment recorded, awaiting clinician review.',
      tag: 'Needs review'
    },
    'dang-dieu-tri': {
      label: 'In Treatment',
      description: 'Active emergency visits under monitoring and treatment.',
      tag: 'Monitoring'
    },
    'da-roi-ed': {
      label: 'Discharged',
      description: 'Completed emergency visits with final disposition.',
      tag: 'Completed'
    }
  }
}

export function getIntakeStageContent(slug: string, locale: Locale = getLocale()) {
  return stageContentByLocale[locale][slug]
}

export function localizeNotificationTitle(rawTitle: string, esi: number | null, locale: Locale): string {
  const cleaned = rawTitle
    .replace(/^ED-[A-Za-z0-9-]+:\s*/i, '')
    .replace(esi ? /^ESI\s*[1-5]\s*[:·–-]?\s*/i : /$^/, '')

  if (locale === 'vi') {
    return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : ''
  }

  const aiMatch = cleaned.match(/^AI gợi ý ESI\s*([1-5])\s*[—-]\s*chờ bác sĩ đánh giá$/i)

  if (aiMatch) return `AI suggested ESI ${aiMatch[1]} — awaiting doctor review`

  const nurseMatch = cleaned.match(/^Bác sĩ\s+(.+?)\s+đã đánh giá ESI\s*([1-5])$/i)

  if (nurseMatch) return `Dr. ${nurseMatch[1]} evaluated ESI ${nurseMatch[2]}`

  if (/^cần ưu tiên xử lý$/i.test(cleaned)) return 'Requires immediate priority care'

  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : ''
}

export function localizeNotificationReason(reason: string | null, locale: Locale): string | null {
  if (!reason || locale === 'vi') return reason

  const aiReason = reason.match(/^AI gợi ý ESI\s*([1-5]);\s*cần bác sĩ đánh giá lâm sàng\.?$/i)

  if (aiReason) return `AI suggested ESI ${aiReason[1]}; clinical review required.`

  return reason
}
