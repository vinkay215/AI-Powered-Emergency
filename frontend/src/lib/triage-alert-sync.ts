const SELF_TRIAGE_STORAGE_KEY = 'triageflow:self-triage-actions'
const SELF_SUPPRESS_TTL_MS = 30_000

type SelfTriageEntry = {
  visitId: string
  sourceTag: 'ai-review' | 'nurse-review'
  expiresAt: number
}

function readSelfActions(): SelfTriageEntry[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.sessionStorage.getItem(SELF_TRIAGE_STORAGE_KEY)

    if (!raw) return []

    const parsed = JSON.parse(raw)

    if (!Array.isArray(parsed)) return []

    const now = Date.now()

    return parsed.filter(
      (item): item is SelfTriageEntry =>
        Boolean(item) &&
        typeof item.visitId === 'string' &&
        (item.sourceTag === 'ai-review' || item.sourceTag === 'nurse-review') &&
        typeof item.expiresAt === 'number' &&
        item.expiresAt > now
    )
  } catch {
    return []
  }
}

export function recordSelfTriageAction(visitId: string, sourceTag: 'ai-review' | 'nurse-review'): void {
  if (typeof window === 'undefined') return

  try {
    const next = [
      ...readSelfActions().filter(item => !(item.visitId === visitId && item.sourceTag === sourceTag)),
      { visitId, sourceTag, expiresAt: Date.now() + SELF_SUPPRESS_TTL_MS }
    ].slice(-20)

    window.sessionStorage.setItem(SELF_TRIAGE_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Session storage is optional.
  }
}

export function isSelfTriggeredTriageNotice(visitId: string, eventKey: string): boolean {
  const sourceTag = eventKey.split(':', 1)[0]

  if (sourceTag !== 'ai-review' && sourceTag !== 'nurse-review') return false

  return readSelfActions().some(item => item.visitId === visitId && item.sourceTag === sourceTag)
}

/**
 * Route real-time alert popups/sounds strictly to the receiving role (A triggers -> B sees).
 */
export function shouldNotifyRoleForAlert(role: string, eventKey: string): boolean {
  if (role === 'doctor') return eventKey.startsWith('ai-review:')
  if (role === 'nurse') return eventKey.startsWith('nurse-review:')

  return eventKey.startsWith('ai-review:') || eventKey.startsWith('nurse-review:')
}
