import 'server-only'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export type Role = 'nurse' | 'doctor' | 'manager' | 'admin' | 'staff'
export type SessionUser = {
  id: string
  email: string
  full_name: string
  role: Role
  permissions: string[]
  gender?: string | null
  professional_role?: string | null
  avatar_present?: boolean
  must_change_password: boolean
}
export const backendUrl = process.env.BACKEND_API_URL ?? 'http://127.0.0.1:8000'

export async function sessionUser(): Promise<SessionUser> {
  const token = (await cookies()).get('triage_session')?.value

  if (!token) redirect('/dang-nhap')

  let response: Response

  try {
    response = await fetch(`${backendUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    })
  } catch {
    // A connection failure is not an expired session. Keep the HttpOnly cookie
    // and deny workspace access until the real backend can verify it again.
    redirect('/ket-noi-backend')
  }

  if (response.status === 401) {
    const body = await response.json().catch(() => null)

    redirect(body?.detail === 'ACCOUNT_LOCKED' ? '/dang-nhap?reason=locked' : '/dang-nhap')
  }

  if (!response.ok) redirect('/ket-noi-backend')

  return response.json()
}

export async function roleUser(role: Role) {
  const user = await sessionUser()

  if (user.must_change_password) redirect('/doi-mat-khau')

  if (user.role !== role && user.role !== 'admin') redirect(`/${user.role}?reason=forbidden`)

  return user
}

export async function managerOnlyUser() {
  const user = await sessionUser()

  if (user.must_change_password) redirect('/doi-mat-khau')

  if (user.role !== 'manager') redirect(`/${user.role}?reason=forbidden`)

  return user
}

export function validOrigin(request: Request) {
  const origin = request.headers.get('origin')

  const expectedOrigins = (process.env.APP_ORIGIN ?? new URL(request.url).origin)
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)

  if (origin && expectedOrigins.includes(origin)) return true
  if (process.env.NODE_ENV === 'production' || !origin) return false

  // A Quick Tunnel has a per-run hostname. Permit only same-origin HTTPS requests
  // whose forwarded host is that exact trycloudflare hostname; do not trust a wildcard origin.
  try {
    const parsedOrigin = new URL(origin)
    const forwardedHost = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
    const forwardedProtocol = request.headers.get('x-forwarded-proto')

    return Boolean(
      forwardedHost &&
      forwardedProtocol === 'https' &&
      parsedOrigin.protocol === 'https:' &&
      parsedOrigin.host === forwardedHost &&
      parsedOrigin.hostname.endsWith('.trycloudflare.com')
    )
  } catch {
    return false
  }
}
