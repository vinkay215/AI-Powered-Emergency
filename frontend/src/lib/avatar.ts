/**
 * Centralized avatar resolution logic for staff and users.
 *
 * Requirements:
 * 1. Priority order:
 *    Uploaded avatar -> Doctor default avatar by gender -> Generic fallback (null).
 * 2. Doctor default avatars:
 *    - Male: '/images/avatars/avatar-doctor-male.svg'
 *    - Female: '/images/avatars/avatar-doctor-female.svg'
 * 3. Applies ONLY to professional_role = Doctor ('doctor').
 *    Does NOT apply to Nurse, Technician or other roles.
 */

export const DOCTOR_MALE_AVATAR = '/images/avatars/avatar-doctor-male.svg'
export const DOCTOR_FEMALE_AVATAR = '/images/avatars/avatar-doctor-female.svg'

/**
 * Checks whether the given professional role or system role is Doctor.
 * Professional role takes precedence.
 */
export function isDoctorRole(professionalRole?: string | null, systemRole?: string | null): boolean {
  if (professionalRole) {
    const roleNorm = professionalRole.trim().toLowerCase()

    return roleNorm === 'doctor' || roleNorm === 'bac-si' || roleNorm === 'bác sĩ'
  }

  if (systemRole) {
    const sysNorm = systemRole.trim().toLowerCase()

    return sysNorm === 'doctor' || sysNorm === 'bac-si' || sysNorm === 'bác sĩ'
  }

  return false
}

/**
 * Gets default doctor avatar according to gender:
 * - Male ('M', 'male', 'nam'): avatar-doctor-male.svg
 * - Female ('F', 'female', 'nu', 'nữ'): avatar-doctor-female.svg
 * - Other / unknown / undefined: null
 */
export function getDoctorDefaultAvatar(gender?: string | null): string | null {
  if (!gender) return null
  const g = gender.trim().toUpperCase()

  if (g === 'M' || g === 'MALE' || g === 'NAM') {
    return DOCTOR_MALE_AVATAR
  }

  if (g === 'F' || g === 'FEMALE' || g === 'NU' || g === 'NỮ') {
    return DOCTOR_FEMALE_AVATAR
  }

  return null
}

export type AvatarPersonLike = {
  id?: string | null
  avatar_present?: boolean | null
  avatar_data?: string | null
  professional_role?: string | null
  role?: string | null
  gender?: string | null
}

/**
 * Resolves the appropriate avatar URL:
 * 1. Custom uploaded avatar (data URL or uploaded image endpoint)
 * 2. Doctor default avatar by gender (only if professional role is Doctor)
 * 3. Fallback: null (triggers AvatarFallback in components)
 */
export function getStaffAvatarUrl(person?: AvatarPersonLike | null): string | null {
  if (!person) return null

  // Priority 1: Uploaded avatar
  if (person.avatar_data && typeof person.avatar_data === 'string' && person.avatar_data.trim() !== '') {
    return person.avatar_data
  }

  if (person.avatar_present && person.id) {
    return `/api/backend/api/v1/users/${person.id}/avatar`
  }

  // Priority 2: Doctor default avatar by gender
  if (isDoctorRole(person.professional_role, person.role)) {
    const doctorAvatar = getDoctorDefaultAvatar(person.gender)

    if (doctorAvatar) {
      return doctorAvatar
    }
  }

  // Priority 3: Fallback
  return null
}
