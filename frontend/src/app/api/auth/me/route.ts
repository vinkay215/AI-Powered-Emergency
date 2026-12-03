import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { backendUrl } from '@/lib/session'

export async function GET() {
  const token = (await cookies()).get('triage_session')?.value

  if (!token) return NextResponse.json({ detail: 'AUTHENTICATION_REQUIRED' }, { status: 401 })

  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    })

    return NextResponse.json(await response.json(), { status: response.status })
  } catch {
    return NextResponse.json({ detail: 'BACKEND_UNAVAILABLE' }, { status: 503 })
  }
}
