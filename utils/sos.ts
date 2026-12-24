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

/** How calm the sea behind the countdown is: 0 at the start, 1 when it is over. */
export function seaCalm(progress: number): number {
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0
  // Eases out: the sea visibly settles in the first minutes, when people need to see it.
  return 1 - (1 - p) * (1 - p)
}

/** The colour at `t` (0..1) along three "#rrggbb" stops. */
export function mixHex(stops: readonly [string, string, string], t: number): string {
  const at = Math.min(1, Math.max(0, t)) * 2
  const i = at < 1 ? 0 : 1
  const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
  const from = rgb(stops[i])
  const to = rgb(stops[i + 1])
  return `#${from
    .map((v, k) =>
      Math.round(v + (to[k] - v) * (at - i))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
