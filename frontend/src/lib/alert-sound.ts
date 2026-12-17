let sharedContext: AudioContext | null = null
let lastPlayedAt = 0

type AudioContextConstructor = typeof AudioContext

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null

  const win = window as Window & { webkitAudioContext?: AudioContextConstructor }

  return window.AudioContext ?? win.webkitAudioContext ?? null
}

function getAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor()

  if (!Ctor) return null

  try {
    if (!sharedContext || sharedContext.state === 'closed') {
      sharedContext = new Ctor()
    }

    return sharedContext
  } catch {
    return null
  }
}

export function unlockAlertAudio(): void {
  const ctx = getAudioContext()

  if (!ctx || ctx.state !== 'suspended') return

  void ctx.resume().catch(() => undefined)
}

export function installAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => undefined

  const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart']

  const onGesture = () => {
    unlockAlertAudio()

    if (sharedContext?.state === 'running') {
      events.forEach(eventName => window.removeEventListener(eventName, onGesture))
    }
  }

  events.forEach(eventName => window.addEventListener(eventName, onGesture, { passive: true }))

  return () => {
    events.forEach(eventName => window.removeEventListener(eventName, onGesture))
  }
}

function scheduleTone(ctx: AudioContext, startTime: number, frequency: number, duration: number, peakGain = 0.16) {
  const oscillator = ctx.createOscillator()
  const harmonic = ctx.createOscillator()
  const gain = ctx.createGain()

  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, startTime)

  harmonic.type = 'triangle'
  harmonic.frequency.setValueAtTime(frequency * 1.5, startTime)

  gain.gain.setValueAtTime(0.0001, startTime)
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.018)
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

  const harmonicGain = ctx.createGain()

  harmonicGain.gain.setValueAtTime(0.22, startTime)

  oscillator.connect(gain)
  harmonic.connect(harmonicGain)
  harmonicGain.connect(gain)
  gain.connect(ctx.destination)

  oscillator.start(startTime)
  harmonic.start(startTime)
  oscillator.stop(startTime + duration + 0.02)
  harmonic.stop(startTime + duration + 0.02)
}

function playSequence(notes: Array<{ offset: number; frequency: number; duration: number; peakGain?: number }>, cooldownMs = 1200): void {
  const nowMs = Date.now()

  if (nowMs - lastPlayedAt < cooldownMs) return

  const ctx = getAudioContext()

  if (!ctx) return

  const triggerChime = () => {
    if (ctx.state !== 'running') return

    lastPlayedAt = Date.now()

    const base = ctx.currentTime + 0.01

    notes.forEach(note => {
      scheduleTone(ctx, base + note.offset, note.frequency, note.duration, note.peakGain ?? 0.16)
    })
  }

  if (ctx.state === 'suspended') {
    void ctx.resume().then(triggerChime).catch(() => undefined)

    return
  }

  triggerChime()
}

/**
 * Play a crisp two-pulse clinical alert chime for critical ESI 1 events.
 */
export function playCriticalEsiSound(): void {
  playSequence([
    { offset: 0, frequency: 987.77, duration: 0.13, peakGain: 0.18 },
    { offset: 0.12, frequency: 1318.51, duration: 0.18, peakGain: 0.18 },
    { offset: 0.34, frequency: 987.77, duration: 0.13, peakGain: 0.18 },
    { offset: 0.46, frequency: 1318.51, duration: 0.22, peakGain: 0.18 }
  ])
}

/**
 * Play a gentle clinical chime when AI generates an ESI suggestion awaiting doctor review.
 */
export function playAiReviewSound(): void {
  playSequence([
    { offset: 0, frequency: 783.99, duration: 0.12, peakGain: 0.12 },
    { offset: 0.11, frequency: 1046.5, duration: 0.2, peakGain: 0.13 }
  ])
}
