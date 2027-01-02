/**
 * Pure quit math. Everything the app shows about time and money comes from
 * here, from data the user entered or logged, so every number can be explained
 * in one sentence and unit-tested without a renderer.
 *
 * - The current run starts at the last slip (or the quit date).
 * - Total vape-free time never goes down (owner's call, 2026-12-27). The part
 *   of a slip's day before the slip (from midnight, or from the previous slip
 *   or the quit if later) does not count, but it is not taken back: the total
 *   rests at its highest value until the time after the slip has made up for
 *   it, at most one day per day with a slip, then grows again.
 * - Money saved is the user's own weekly spend, spread over vape-free days.
 */

export const MS_PER_HOUR = 1000 * 60 * 60
export const MS_PER_DAY = MS_PER_HOUR * 24

/** The most a week on vapes can be set to. */
export const MAX_WEEKLY_SPEND = 100000

/** Local calendar day as YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * The same local time `n` calendar days later (or earlier). Adding 24 h blocks
 * skips or repeats a date near midnight when the clocks change.
 */
export function shiftCalendarDays(date: Date, n: number): Date {
  const shifted = new Date(date)
  shifted.setDate(shifted.getDate() + n)
  return shifted
}

/** Local midnight of the day `date` falls on. */
export function localDayStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function toMs(iso: string | null | undefined): number | null {
  if (!iso) return null
  const ms = new Date(iso).getTime()
  return Number.isFinite(ms) ? ms : null
}

/**
 * A slip and the midnight its day began at where the user was. Stored with the
 * slip, so a flight does not price past slips again. A bare timestamp (or one
 * without a usable dayStart) takes the phone's current time zone.
 */
export interface Slip {
  at: string
  dayStart?: string
}

function parseSlip(slip: string | Slip): { ms: number; dayStart: number } | null {
  const ms = toMs(typeof slip === 'string' ? slip : slip.at)
  if (ms === null) return null
  const stored = typeof slip === 'string' ? null : toMs(slip.dayStart)
  // The day the clocks go back has 25 hours.
  const usable = stored !== null && stored <= ms && ms - stored <= 25 * MS_PER_HOUR
  return { ms, dayStart: usable ? stored : localDayStart(new Date(ms)).getTime() }
}

/**
 * True when their stop date is another day than the one they set the app up on
 * (stopped long before, or moved the date later in Settings): programme day
 * numbers ("Day 6", "One week in") would contradict their own count.
 */
export function programDayMisleads(
  quitDate: string | null | undefined,
  programStartedAt: string | null,
): boolean {
  const quit = toMs(quitDate)
  const started = toMs(programStartedAt)
  if (quit === null || started === null) return false
  return localDateKey(new Date(quit)) !== localDateKey(new Date(started))
}

export interface QuitStats {
  /** Time since the current run started (last slip or quit date). */
  currentRunMs: number
  /** Longest stretch between quit date, slips and now. */
  longestRunMs: number
  /** Vape-free time in total. Rests after a slip, never goes down. */
  totalVapeFreeMs: number
  /** How long the total still rests after a slip; 0 while it grows. */
  totalRestsForMs: number
  /** Distinct local days with at least one slip, on or after the quit date. */
  slipDays: number
}

export function computeQuitStats(input: {
  quitDate: string | null
  slipDates: (string | Slip)[]
  now?: Date
}): QuitStats {
  const now = (input.now ?? new Date()).getTime()
  const quitMs = toMs(input.quitDate)
  if (quitMs === null || quitMs > now) {
    return { currentRunMs: 0, longestRunMs: 0, totalVapeFreeMs: 0, totalRestsForMs: 0, slipDays: 0 }
  }

  const slips = input.slipDates
    .map(parseSlip)
    .filter((s): s is NonNullable<typeof s> => s !== null && s.ms >= quitMs && s.ms <= now)
    .sort((a, b) => a.ms - b.ms)

  const boundaries = [quitMs, ...slips.map((s) => s.ms), now]
  let longestRunMs = 0
  for (let i = 1; i < boundaries.length; i++) {
    longestRunMs = Math.max(longestRunMs, boundaries[i] - boundaries[i - 1])
  }

  const currentRunMs = now - boundaries[boundaries.length - 2]
  const slipDays = new Set(slips.map((s) => s.dayStart)).size
  let lostMs = 0
  let peakMs = 0
  let previous = quitMs
  for (const { ms: slip, dayStart } of slips) {
    // The total only falls behind at a slip, so its highest values are here.
    peakMs = Math.max(peakMs, slip - quitMs - lostMs)
    // Capped: the day the clocks go back has 25 hours.
    lostMs += Math.min(MS_PER_DAY, slip - Math.max(dayStart, previous))
    previous = slip
  }
  const countedMs = now - quitMs - lostMs
  const totalVapeFreeMs = Math.max(peakMs, countedMs)

  return {
    currentRunMs,
    longestRunMs,
    totalVapeFreeMs,
    totalRestsForMs: totalVapeFreeMs - countedMs,
    slipDays,
  }
}

/** A screen's clock ticks every half minute; anything later is another clock. */
const JUST_LOGGED_MS = 5 * 60_000

/**
 * The screen's clock, moved up to an event saved since its last tick, so a new
 * slip counts at once instead of looking like it lies in the future.
 */
export function nowIncluding(ticked: Date, events: (string | null | undefined)[]): Date {
  const tick = ticked.getTime()
  let latest = tick
  for (const iso of events) {
    const ms = toMs(iso)
    if (ms !== null && ms > latest && ms - tick <= JUST_LOGGED_MS) latest = ms
  }
  return latest === tick ? ticked : new Date(latest)
}

/**
 * A soft word that a slip happened, today and the day after; then null. The
 * number no longer shows it (the total only rests), so the app says it.
 */
export function slipNote(slipDate: Date | null, now: Date): string | null {
  if (!slipDate) return null
  const key = localDateKey(slipDate)
  if (key === localDateKey(now)) return 'You slipped today. It happens.'
  if (key === localDateKey(shiftCalendarDays(now, -1))) return 'You slipped yesterday. It happens.'
  return null
}

/** Money not spent on vaping over the given vape-free time. */
export function moneySaved(weeklySpend: number, vapeFreeMs: number): number {
  if (!Number.isFinite(weeklySpend) || weeklySpend <= 0) return 0
  if (!Number.isFinite(vapeFreeMs) || vapeFreeMs <= 0) return 0
  return (weeklySpend / 7) * (vapeFreeMs / MS_PER_DAY)
}

/** Whole days plus the leftover hours and minutes, for the clock. */
export function splitDuration(ms: number): { days: number; hours: number; minutes: number } {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0
  const days = Math.floor(safe / MS_PER_DAY)
  const hours = Math.floor((safe % MS_PER_DAY) / MS_PER_HOUR)
  const minutes = Math.floor((safe % MS_PER_HOUR) / 60000)
  return { days, hours, minutes }
}

/** "Day 1" is the first 24 hours, so the day number is whole days + 1. */
export function dayNumber(ms: number): number {
  return splitDuration(ms).days + 1
}

/** Currencies without a smaller unit: there is no half a yen. */
const NO_CENTS: ReadonlySet<string> = new Set(
  'BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF'.split(' '),
)

/** What a year costs at this weekly spend, rounded to two significant figures. */
export function yearlySpend(weeklySpend: number): number {
  const year = weeklySpend * 52
  if (!(year >= 1)) return 0
  const step = 10 ** Math.max(0, Math.floor(Math.log10(year)) - 1)
  return Math.round(year / step) * step
}

/**
 * Format an amount in the user's currency. Falls back to a plain number with
 * the code when Intl cannot format that currency.
 */
export function formatMoney(amount: number, currency: string, locale?: string): string {
  const value = Number.isFinite(amount) ? amount : 0
  const maximumFractionDigits = value >= 100 || NO_CENTS.has(currency) ? 0 : 2
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits,
      minimumFractionDigits: maximumFractionDigits === 0 ? 0 : 2,
    }).format(value)
  } catch {
    return `${value.toFixed(maximumFractionDigits)} ${currency}`
  }
}

/** "$", "Kč", "zł"; the code itself when there is no symbol. */
export function currencySymbol(currency: string, locale?: string): string {
  try {
    // Not formatToParts: Hermes on iOS does not have it.
    const zero = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    }).format(0)
    // Digits of any script (Arabic too), separators and direction marks go.
    return zero.replace(/[\p{Nd}\p{P}\p{Cf}\s]/gu, '') || currency
  } catch {
    return currency
  }
}

// ---------------------------------------------------------------------------
// Free window before the paywall
// ---------------------------------------------------------------------------

/**
 * Everything is free for the first 72 hours after onboarding: the hardest days
 * of a quit, and enough time for the user to have their own data in the app
 * before it asks for money. Reverses the 2026-06-30 "wall right after
 * calibration" decision; owner asked for the whole remake plan on 2026-11-29.
 */
export const FREE_WINDOW_HOURS = 72

export function freeWindowEndsAt(onboardedAt: string | null): number | null {
  const start = toMs(onboardedAt)
  return start === null ? null : start + FREE_WINDOW_HOURS * MS_PER_HOUR
}

/** True while the user is inside the free window. Unknown start = not free. */
export function isInFreeWindow(onboardedAt: string | null, now: Date = new Date()): boolean {
  const end = freeWindowEndsAt(onboardedAt)
  if (end === null) return false
  const start = end - FREE_WINDOW_HOURS * MS_PER_HOUR
  const t = now.getTime()
  // A clock set back before onboarding is not a reason to grant free time.
  return t >= start && t < end
}

/** Whole hours left in the free window, rounded up; 0 when outside it. */
export function freeHoursLeft(onboardedAt: string | null, now: Date = new Date()): number {
  if (!isInFreeWindow(onboardedAt, now)) return 0
  const end = freeWindowEndsAt(onboardedAt) as number
  return Math.ceil((end - now.getTime()) / MS_PER_HOUR)
}

/** The earliest of several ISO timestamps; invalid and empty values are ignored. */
export function earliestIso(...values: (string | null | undefined)[]): string | null {
  let best: { iso: string; ms: number } | null = null
  for (const iso of values) {
    const ms = toMs(iso)
    if (ms === null) continue
    if (!best || ms < best.ms) best = { iso: iso as string, ms }
  }
  return best ? best.iso : null
}

/** Day counts the home screen's day ring fills toward, in order. */
export const DAY_MILESTONES = [1, 3, 7, 14, 21, 30, 60, 90, 180, 365] as const
/** Beaten-craving counts the craving ring fills toward, in order. */
export const CRAVING_MILESTONES = [1, 3, 5, 10, 25, 50, 100, 250, 500, 1000] as const

/**
 * The next milestone strictly above `value` from `steps`. Past the last step
 * it keeps adding the last step (365 → 730 → 1095 days).
 */
export function nextMilestone(value: number, steps: readonly number[]): number {
  const found = steps.find((s) => s > value)
  if (found !== undefined) return found
  const last = steps[steps.length - 1] ?? 1
  return (Math.floor(value / last) + 1) * last
}

/** The next "round" money amount above `value`: 1, 2, 5, 10, 20, 50, 100, ... */
export function nextRoundAmount(value: number): number {
  if (!(value > 0)) return 10
  if (!Number.isFinite(value)) return value
  let magnitude = 10 ** Math.floor(Math.log10(value))
  for (;;) {
    for (const m of [1, 2, 5]) {
      if (m * magnitude > value) return m * magnitude
    }
    magnitude *= 10
  }
}
