'use client'

import { useEffect, useRef, useState } from 'react'

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline'

export function useEdRealtime(onRefresh: () => Promise<void>) {
  const [status, setStatus] = useState<RealtimeStatus>('connecting')
  const refreshRef = useRef(onRefresh)

  useEffect(() => {
    refreshRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    let disposed = false
    let socket: WebSocket | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let refreshTimer: ReturnType<typeof setTimeout> | null = null
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null
    let retryDelay = 1000
    let hadInteraction = false

    const markInteraction = () => {
      hadInteraction = true
    }

    window.addEventListener('pointerdown', markInteraction, { passive: true })
    window.addEventListener('keydown', markInteraction, { passive: true })
    window.addEventListener('scroll', markInteraction, { passive: true })

    const sendHeartbeat = (activeFlag: boolean) => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'heartbeat', active: activeFlag }))
      }
    }

    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer)
      refreshTimer = setTimeout(() => void refreshRef.current(), 250)
    }

    const connect = () => {
      if (disposed) return
      setStatus(retryDelay === 1000 ? 'connecting' : 'reconnecting')
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const fallback = `${protocol}//${window.location.hostname}:8000/api/v1/realtime`
      const configuredRealtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL

      const usesLoopbackBackend =
        configuredRealtimeUrl?.startsWith('ws://localhost:') ||
        configuredRealtimeUrl?.startsWith('ws://127.0.0.1:')

      const realtimeUrl =
        protocol === 'wss:' && usesLoopbackBackend
          ? `${protocol}//${window.location.host}/api/v1/realtime`
          : configuredRealtimeUrl || fallback

      socket = new WebSocket(realtimeUrl)

      socket.onopen = () => {
        retryDelay = 1000
        setStatus('connected')
        sendHeartbeat(true)
        hadInteraction = false
        scheduleRefresh()
      }

      socket.onmessage = event => {
        try {
          const payload = JSON.parse(String(event.data)) as { type?: string }

          if (payload.type !== 'connected' && payload.type !== 'pong') scheduleRefresh()
        } catch {
          scheduleRefresh()
        }
      }

      socket.onerror = () => socket?.close()

      socket.onclose = () => {
        if (disposed) return
        setStatus('reconnecting')
        retryTimer = setTimeout(connect, retryDelay)
        retryDelay = Math.min(retryDelay * 2, 15000)
      }
    }

    connect()

    heartbeatTimer = setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) {
        sendHeartbeat(hadInteraction)
        hadInteraction = false
      }
    }, 30000)

    const fallbackPoll = setInterval(() => {
      if (socket?.readyState !== WebSocket.OPEN) {
        setStatus('offline')
        void refreshRef.current()
      }
    }, 15000)

    return () => {
      disposed = true
      window.removeEventListener('pointerdown', markInteraction)
      window.removeEventListener('keydown', markInteraction)
      window.removeEventListener('scroll', markInteraction)
      if (heartbeatTimer) clearInterval(heartbeatTimer)
      clearInterval(fallbackPoll)
      if (retryTimer) clearTimeout(retryTimer)
      if (refreshTimer) clearTimeout(refreshTimer)
      socket?.close()
    }
  }, [])

  return status
}
