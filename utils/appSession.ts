/**
 * App opens and session length. Control Center, a system prompt or Apple's
 * purchase sheet only make the app inactive for a moment: coming back from
 * those is neither a new open nor a new session.
 */
export type SessionChange = { type: 'opened' } | { type: 'backgrounded'; seconds: number }

export function createSessionTracker(startedAt: number) {
  let start = startedAt
  let away = false
  return (state: string, now: number): SessionChange | null => {
    if (state === 'background' && !away) {
      away = true
      return { type: 'backgrounded', seconds: Math.round((now - start) / 1000) }
    }
    if (state === 'active' && away) {
      away = false
      start = now
      return { type: 'opened' }
    }
    return null
  }
}
