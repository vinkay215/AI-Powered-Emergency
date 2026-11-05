import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { backendUrl, validOrigin } from '@/lib/session'

export async function POST(request: Request) {
  if (!validOrigin(request)) return NextResponse.json({ detail: 'INVALID_ORIGIN' }, { status: 403 })
  const cookie = await cookies()
  const token = cookie.get('triage_session')?.value

  if (!token) return NextResponse.json({ detail: 'AUTHENTICATION_REQUIRED' }, { status: 401 })

  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: await request.text(),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    })

    const result = NextResponse.json(await response.json(), { status: response.status })

    if (response.ok) result.cookies.delete('triage_session')

    return result
  } catch {
    return NextResponse.json({ detail: 'BACKEND_UNAVAILABLE' }, { status: 503 })
  }
}
