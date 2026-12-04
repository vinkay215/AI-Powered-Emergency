import type { Role } from '@/lib/session'

export type StaffRecord = {
  id: string
  full_name: string
  email: string
  role: Role
  is_active: boolean
  employee_code: string | null
  date_of_birth: string | null
  gender: string | null
  phone: string | null
  country: string | null
  address: string | null
  department: string | null
  professional_role: string | null
  specialty: string | null
  job_title: string | null
  employment_status: string
  start_date: string | null
  account_status: string
  avatar_present: boolean
  avatar_data?: string | null
}
export type StaffCatalog = {
  professions: { code: string; label: string; specialties: string[] }[]
  departments: string[]
  countries: string[]
  system_roles: { code: Role; label: string }[]
}
export type StaffDirectory = {
  items: StaffRecord[]
  total: number
  limit: number
  offset: number
  counts: Record<string, number>
}
export const accountLabels: Record<string, string> = {
  active: 'Hoạt động',
  locked: 'Tạm khóa',
  pending: 'Chưa kích hoạt'
}
export const employmentLabels: Record<string, string> = {
  working: 'Đang công tác',
  leave: 'Tạm nghỉ',
  departed: 'Đã nghỉ việc'
}
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map(part => part[0])
    .join('')
    .toUpperCase()

export { getStaffAvatarUrl, getDoctorDefaultAvatar, isDoctorRole } from '@/lib/avatar'
