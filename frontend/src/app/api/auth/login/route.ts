import { NextResponse } from 'next/server'

import { backendUrl, validOrigin } from '@/lib/session'

export async function POST(request: Request) {
  if (!validOrigin(request)) return NextResponse.json({ detail: 'INVALID_ORIGIN' }, { status: 403 })

  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: await request.text(),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    })

    const body = await response.json()

    if (!response.ok) return NextResponse.json(body, { status: response.status })
    const result = NextResponse.json({ user: body.user })

    result.cookies.set('triage_session', body.access_token, {
      httpOnly: true,
      sameSite: 'lax',
      secure:
        process.env.NODE_ENV === 'production' ||
        request.headers.get('x-forwarded-proto') === 'https' ||
        request.url.startsWith('https://'),
      maxAge: body.expires_in,
      path: '/'
    })

    return result
  } catch {
    return NextResponse.json({ detail: 'BACKEND_UNAVAILABLE' }, { status: 503 })
  }
}
