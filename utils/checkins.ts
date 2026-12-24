/**
 * Pure helpers over the logs: today's check-in, the cravings chart, what
 * worked last time. All "days" are the user's local calendar days.
 */
import type { CravingBucket, Tactic, VapingLog } from '@/store/logsStore'
import { MS_PER_DAY, localDateKey } from '@/utils/quit'

/** The check-in logged on the given local day, if any (newest wins). */
export function checkInForDay(logs: VapingLog[], day: Date): VapingLog | undefined {
  const key = localDateKey(day)
  return logs.find(
    (log) => log.entryType === 'checkIn' && localDateKey(new Date(log.timestamp)) === key,
  )
}

export interface CravingDay {
  dateKey: string
  /** Single-letter weekday for the chart axis. */
  weekday: string
  /** null = no check-in that day. */
  bucket: CravingBucket | null
}

/**
 * Local noon `n` calendar days before `date`. Stepping by 24 h breaks on
 * daylight-saving days (a day repeats or is skipped near midnight).
 */
export function daysBefore(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - n, 12)
}

export const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** Local noon of each of the last seven days, oldest first (safe across DST). */
export function lastSevenDays(now: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => daysBefore(now, 6 - i))
}

/** How many of the last seven local days (today included) have a check-in (a closed day). */
export function checkInsThisWeek(logs: VapingLog[], now: Date): number {
  return lastSevenDays(now).filter((d) => checkInForDay(logs, d)).length
}

/** The last `days` local days, oldest first, with that day's craving bucket. */
export function cravingSeries(
  logs: VapingLog[],
  days: number,
  now: Date = new Date(),
): CravingDay[] {
  const series: CravingDay[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = daysBefore(now, i)
    const checkIn = checkInForDay(logs, day)
    series.push({
      dateKey: localDateKey(day),
      weekday: WEEKDAY_LETTERS[day.getDay()],
      bucket: checkIn?.cravings ?? null,
    })
  }
  return series
}

/** The tactic from the most recent craving the user got through, if they named one. */
export function lastWorkingTactic(logs: VapingLog[]): Tactic | undefined {
  return logs.find((log) => log.entryType === 'cravingResisted' && log.tactic)?.tactic
}

/** Consecutive local days with a check-in, ending today or yesterday. */
export function checkInStreak(logs: VapingLog[], now: Date = new Date()): number {
  const days = new Set(
    logs.filter((l) => l.entryType === 'checkIn').map((l) => localDateKey(new Date(l.timestamp))),
  )
  let cursor = daysBefore(now, 0)
  if (!days.has(localDateKey(cursor))) cursor = daysBefore(cursor, 1)
  let streak = 0
  while (days.has(localDateKey(cursor))) {
    streak++
    cursor = daysBefore(cursor, 1)
  }
  return streak
}

/**
 * Average craving bucket of the older half vs the newer half of the days that
 * have a check-in. null until there are at least 4 check-ins to compare.
 */
export function cravingTrend(series: CravingDay[]): 'down' | 'up' | 'flat' | null {
  const values = series.map((d) => d.bucket).filter((b): b is CravingBucket => b !== null)
  if (values.length < 4) return null
  const mid = Math.floor(values.length / 2)
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const diff = avg(values.slice(mid)) - avg(values.slice(0, mid))
  if (diff <= -0.34) return 'down'
  if (diff >= 0.34) return 'up'
  return 'flat'
}

/** Most common trigger across slips and beaten cravings in the last `days` days. */
export function topTrigger(
  logs: VapingLog[],
  days = 30,
  now: Date = new Date(),
): { trigger: NonNullable<VapingLog['trigger']>; count: number } | null {
  const cutoff = now.getTime() - days * MS_PER_DAY
  const counts = new Map<NonNullable<VapingLog['trigger']>, number>()
  for (const log of logs) {
    if (!log.trigger) continue
    if (log.entryType !== 'relapse' && log.entryType !== 'cravingResisted') continue
    if (new Date(log.timestamp).getTime() < cutoff) continue
    counts.set(log.trigger, (counts.get(log.trigger) ?? 0) + 1)
  }
  let best: { trigger: NonNullable<VapingLog['trigger']>; count: number } | null = null
  for (const [trigger, count] of counts) {
    if (!best || count > best.count) best = { trigger, count }
  }
  return best
}

export interface LogSection {
  key: string
  /** "Today", "Yesterday", or "Sat, Dec 12" (the year too when it is not this one). */
  title: string
  data: VapingLog[]
}

/** Logs (newest first) grouped by local day, in the same order. */
export function logsByDay(logs: VapingLog[], now: Date = new Date()): LogSection[] {
  const sections: LogSection[] = []
  const today = localDateKey(now)
  const yesterday = localDateKey(daysBefore(now, 1))
  for (const log of logs) {
    const day = new Date(log.timestamp)
    const key = localDateKey(day)
    const last = sections[sections.length - 1]
    if (last?.key === key) {
      last.data.push(log)
      continue
    }
    const title =
      key === today
        ? 'Today'
        : key === yesterday
          ? 'Yesterday'
          : day.toLocaleDateString(undefined, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' as const }),
            })
    sections.push({ key, title, data: [log] })
  }
  return sections
}
