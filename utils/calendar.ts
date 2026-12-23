/** Pure month-grid math for the date picker. All dates are local, at noon (safe across DST). */
import { daysBefore } from '@/utils/checkins'
import { MS_PER_DAY } from '@/utils/quit'

/** The weeks of a month, each 7 cells; null = a day of another month. */
export function monthWeeks(year: number, month: number, firstWeekday = 0): (Date | null)[][] {
  const lead = (new Date(year, month, 1, 12).getDay() - firstWeekday + 7) % 7
  const count = new Date(year, month + 1, 0, 12).getDate()
  const cells: (Date | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= count; d++) cells.push(new Date(year, month, d, 12))
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

/** Whole local calendar days from `date` to `now` (0 = today). */
export function calendarDaysAgo(date: Date, now: Date): number {
  return Math.round((daysBefore(now, 0).getTime() - daysBefore(date, 0).getTime()) / MS_PER_DAY)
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
