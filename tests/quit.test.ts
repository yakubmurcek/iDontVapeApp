import { describe, expect, it } from 'vitest'

import {
  FREE_WINDOW_HOURS,
  MS_PER_DAY,
  MS_PER_HOUR,
  computeQuitStats,
  dayNumber,
  formatMoney,
  freeHoursLeft,
  isInFreeWindow,
  moneySaved,
  splitDuration,
} from '../utils/quit'

const quit = new Date(2026, 10, 1, 10, 0, 0) // 1 Nov 2026 10:00 local
const at = (days: number, hours = 0) =>
  new Date(quit.getTime() + days * MS_PER_DAY + hours * MS_PER_HOUR)

describe('computeQuitStats', () => {
  it('counts everything since the quit date when there are no slips', () => {
    const s = computeQuitStats({ quitDate: quit.toISOString(), slipDates: [], now: at(3) })
    expect(s.currentRunMs).toBe(3 * MS_PER_DAY)
    expect(s.longestRunMs).toBe(3 * MS_PER_DAY)
    expect(s.totalVapeFreeMs).toBe(3 * MS_PER_DAY)
    expect(s.slipDays).toBe(0)
  })

  it('restarts only the current run on a slip; total loses that one day', () => {
    const slip = at(5).toISOString()
    const s = computeQuitStats({ quitDate: quit.toISOString(), slipDates: [slip], now: at(7) })
    expect(s.currentRunMs).toBe(2 * MS_PER_DAY)
    expect(s.longestRunMs).toBe(5 * MS_PER_DAY)
    expect(s.totalVapeFreeMs).toBe(6 * MS_PER_DAY)
    expect(s.slipDays).toBe(1)
  })

  it('never shows a total below the current run (slip on day one)', () => {
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [at(0, 5).toISOString()],
      now: at(0, 20),
    })
    expect(s.currentRunMs).toBe(15 * MS_PER_HOUR)
    expect(s.totalVapeFreeMs).toBe(15 * MS_PER_HOUR)
  })

  it('counts two slips on the same day as one lost day', () => {
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [at(4, 1).toISOString(), at(4, 3).toISOString()],
      now: at(10),
    })
    expect(s.slipDays).toBe(1)
    expect(s.totalVapeFreeMs).toBe(9 * MS_PER_DAY)
  })

  it('ignores slips before the quit date or in the future, and unsorted input', () => {
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [
        at(8).toISOString(),
        at(-2).toISOString(),
        at(30).toISOString(),
        at(2).toISOString(),
      ],
      now: at(10),
    })
    expect(s.slipDays).toBe(2)
    expect(s.currentRunMs).toBe(2 * MS_PER_DAY)
    expect(s.longestRunMs).toBe(6 * MS_PER_DAY)
  })

  it('never goes negative and handles a missing or future quit date', () => {
    expect(computeQuitStats({ quitDate: null, slipDates: [] }).totalVapeFreeMs).toBe(0)
    expect(
      computeQuitStats({ quitDate: at(2).toISOString(), slipDates: [], now: at(1) }).currentRunMs,
    ).toBe(0)
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [at(0, 1).toISOString()],
      now: at(0, 5),
    })
    // Never negative, and never below the 4 h run since the slip.
    expect(s.totalVapeFreeMs).toBe(4 * MS_PER_HOUR)
  })
})

describe('moneySaved', () => {
  it('spreads the weekly spend over vape-free days', () => {
    expect(moneySaved(70, 3 * MS_PER_DAY)).toBeCloseTo(30)
    expect(moneySaved(70, 12 * MS_PER_HOUR)).toBeCloseTo(5)
  })

  it('returns 0 for missing or nonsense input', () => {
    expect(moneySaved(0, MS_PER_DAY)).toBe(0)
    expect(moneySaved(Number.NaN, MS_PER_DAY)).toBe(0)
    expect(moneySaved(70, -5)).toBe(0)
  })
})

describe('splitDuration and dayNumber', () => {
  it('splits into days, hours and minutes', () => {
    expect(splitDuration(2 * MS_PER_DAY + 3 * MS_PER_HOUR + 4 * 60000)).toEqual({
      days: 2,
      hours: 3,
      minutes: 4,
    })
    expect(splitDuration(-1)).toEqual({ days: 0, hours: 0, minutes: 0 })
  })

  it('calls the first 24 hours day 1', () => {
    expect(dayNumber(0)).toBe(1)
    expect(dayNumber(MS_PER_DAY - 1)).toBe(1)
    expect(dayNumber(MS_PER_DAY)).toBe(2)
  })
})

describe('formatMoney', () => {
  it('formats in the given currency', () => {
    expect(formatMoney(12.5, 'USD', 'en-US')).toBe('$12.50')
    expect(formatMoney(1234, 'USD', 'en-US')).toBe('$1,234')
  })

  it('falls back when the currency code is invalid', () => {
    expect(formatMoney(5, 'NOT_A_CODE', 'en-US')).toBe('5.00 NOT_A_CODE')
  })
})

describe('free window', () => {
  const onboarded = quit.toISOString()

  it('is free from onboarding until exactly 72 hours later', () => {
    expect(isInFreeWindow(onboarded, at(0))).toBe(true)
    expect(isInFreeWindow(onboarded, at(0, FREE_WINDOW_HOURS - 0.001))).toBe(true)
    expect(isInFreeWindow(onboarded, at(0, FREE_WINDOW_HOURS))).toBe(false)
    expect(isInFreeWindow(onboarded, at(10))).toBe(false)
  })

  it('is never free with an unknown start or a clock set before onboarding', () => {
    expect(isInFreeWindow(null, at(0))).toBe(false)
    expect(isInFreeWindow(onboarded, at(-1))).toBe(false)
  })

  it('reports whole hours left, rounded up', () => {
    expect(freeHoursLeft(onboarded, at(0))).toBe(72)
    expect(freeHoursLeft(onboarded, at(0, 71.5))).toBe(1)
    expect(freeHoursLeft(onboarded, at(4))).toBe(0)
  })
})
