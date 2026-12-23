/**
 * The 15 minute "I'm craving" countdown. Pure, so closing the sheet by
 * accident and coming back can be tested without a renderer.
 */

export const SOS_MS = 15 * 60 * 1000

/** Time left of a countdown; 0 when there is none, it ran out, or the clock was set back. */
export function sosRemainingMs(startedAt: number | null, now: number): number {
  if (startedAt === null || startedAt > now) return 0
  return Math.max(0, SOS_MS - (now - startedAt))
}

/** The start to use when the sheet opens: the running countdown's, else now. */
export function sosStart(startedAt: number | null, now: number): number {
  return startedAt !== null && sosRemainingMs(startedAt, now) > 0 ? startedAt : now
}

/** 760000 -> "12:40". */
export function formatCountdown(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
