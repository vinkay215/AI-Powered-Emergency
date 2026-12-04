import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { backendUrl, validOrigin } from '@/lib/session'

async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params

  if (path[0] !== 'api' || path[1] !== 'v1' || path[2] === 'auth' || path.some(segment => /[.\\/]/.test(segment))) {
    return NextResponse.json({ detail: 'INVALID_PATH' }, { status: 400 })
  }

  if (!['GET', 'HEAD'].includes(request.method) && !validOrigin(request)) {
    return NextResponse.json({ detail: 'INVALID_ORIGIN' }, { status: 403 })
  }

  const token = (await cookies()).get('triage_session')?.value

  if (!token) return NextResponse.json({ detail: 'AUTHENTICATION_REQUIRED' }, { status: 401 })

  try {
    const url = new URL(request.url)

    const requestContentType = request.headers.get('content-type') ?? 'application/json'
    const response = await fetch(`${backendUrl}/${path.map(encodeURIComponent).join('/')}${url.search}`, {
      method: request.method,
      headers: { 'Content-Type': requestContentType, Authorization: `Bearer ${token}` },
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      signal: AbortSignal.timeout(60000)
    })

    const responseContentType = response.headers.get('Content-Type')?.split(';')[0] ?? 'application/json'
    const safeType = ['image/png', 'image/jpeg', 'image/webp'].includes(responseContentType) ? responseContentType : 'application/json'

    return new NextResponse(await response.arrayBuffer(), {
      status: response.status,
      headers: {
        'Content-Type': safeType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        ...(response.headers.get('X-Request-ID') ? { 'X-Request-ID': response.headers.get('X-Request-ID')! } : {})
      }
    })
  } catch {
    return NextResponse.json({ detail: 'BACKEND_UNAVAILABLE' }, { status: 503 })
  }
}

export const GET = forward
export const POST = forward
export const PATCH = forward
