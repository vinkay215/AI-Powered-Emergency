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

    const safeType = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(responseContentType)
      ? responseContentType
      : 'application/json'

    const contentDisposition = response.headers.get('Content-Disposition')

    return new NextResponse(await response.arrayBuffer(), {
      status: response.status,
      headers: {
        'Content-Type': safeType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        ...(safeType === 'application/pdf' && contentDisposition ? { 'Content-Disposition': contentDisposition } : {}),
        ...(response.headers.get('X-Request-ID') ? { 'X-Request-ID': response.headers.get('X-Request-ID')! } : {})
      }
    })
  } catch (err) {
    const cause =
      err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object'
        ? (err.cause as { code?: unknown; message?: unknown })
        : undefined

    const code =
      cause?.code != null
        ? String(cause.code)
        : err instanceof Error && err.name === 'TimeoutError'
          ? 'TIMEOUT'
          : 'CONNECTION_ERROR'

    const reason =
      (typeof cause?.message === 'string' && cause.message) ||
      (err instanceof Error ? err.message : 'Unable to reach backend')

    return NextResponse.json(
      {
        detail: 'BACKEND_UNAVAILABLE',
        error_code: code,
        error_reason: reason.slice(0, 300),
        method: request.method,
        path: `/${path.join('/')}`
      },
      { status: 503 }
    )
  }
}

export const GET = forward
export const POST = forward
export const PUT = forward
export const PATCH = forward
export const DELETE = forward
