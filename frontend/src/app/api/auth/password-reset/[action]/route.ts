import { NextResponse } from 'next/server'

import { backendUrl, validOrigin } from '@/lib/session'

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  if (!validOrigin(request)) return NextResponse.json({ detail: 'INVALID_ORIGIN' }, { status: 403 })
  const { action } = await context.params

  if (!['request', 'verify', 'complete'].includes(action))
    return NextResponse.json({ detail: 'INVALID_PATH' }, { status: 404 })

  try {
    const response = await fetch(`${backendUrl}/api/v1/auth/password-reset/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: await request.text(),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    })

    return NextResponse.json(await response.json(), { status: response.status })
  } catch {
    return NextResponse.json({ detail: 'BACKEND_UNAVAILABLE' }, { status: 503 })
  }
}
