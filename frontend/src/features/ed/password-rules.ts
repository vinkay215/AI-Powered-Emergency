import type { Locale } from '@/lib/i18n'

export const strongPassword = (value: string) =>
  value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^\p{L}\p{N}\s]/u.test(value)

export const passwordHint = 'Ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.'

export function getPasswordHint(locale: Locale = 'vi') {
  return locale === 'en'
    ? 'At least 8 characters, including uppercase, lowercase, a number, and a special character.'
    : passwordHint
}
