/** Pure month-grid math for the date picker. All dates are local, at noon (safe across DST). */
import { daysBefore } from '@/utils/checkins'

/** The weeks of a month, each 7 cells; null = a day of another month. */
export function monthWeeks(year: number, month: number, firstWeekday = 0): (Date | null)[][] {
  const lead = (new Date(year, month, 1, 12).getDay() - firstWeekday + 7) % 7
  const count = new Date(year, month + 1, 0, 12).getDate()
  const cells: (Date | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= count; d++) cells.push(new Date(year, month, d, 12))
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** Whole days between two dates on the calendar, whatever the time of day. */
export function calendarDaysBetween(from: Date, to: Date): number {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  // Rounded: a day with a clock change is 23 or 25 hours long.
  return Math.round((midnight(to) - midnight(from)) / 86_400_000)
}

/** `day`'s date with `time`'s time of day, so moving the start date keeps the hour. */
export function withTimeOf(day: Date, time: Date): Date {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
    time.getSeconds(),
  )
}

/**
 * The moment of the last vape from the onboarding answer: that calendar day at
 * the time of day it was answered (24 h blocks would land a day off across
 * DST). Counted from the answer, not from the end of onboarding, so
 * "Yesterday" said just before midnight keeps its day. "Just now" is `now`.
 */
export function lastVapeAt(
  answer: {
    lastVapeDaysAgo: number
    lastVapeOn: string | null
    lastVapeAnsweredAt?: string | null
  },
  now: Date,
): Date {
  if (!answer.lastVapeOn && answer.lastVapeDaysAgo === 0) return now
  const answered = answer.lastVapeAnsweredAt ? new Date(answer.lastVapeAnsweredAt) : now
  const day = answer.lastVapeOn
    ? new Date(answer.lastVapeOn)
    : daysBefore(answered, answer.lastVapeDaysAgo)
  return withTimeOf(day, answered)
}
