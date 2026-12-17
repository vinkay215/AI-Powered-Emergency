import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { backendUrl, validOrigin } from '@/lib/session'

export async function POST(request: Request) {
  if (!validOrigin(request)) return NextResponse.json({ detail: 'INVALID_ORIGIN' }, { status: 403 })
  const token = (await cookies()).get('triage_session')?.value
  let revoked = !token

  try {
    if (token) {
      const response = await fetch(`${backendUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000)
      })

      revoked = response.ok || response.status === 401
    }
  } catch {
    revoked = false
  }

  const result = NextResponse.json({ status: 'logged_out', server_revoked: revoked })

  result.cookies.delete('triage_session')

  return result
}
