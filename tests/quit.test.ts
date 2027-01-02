import { describe, expect, it } from 'vitest'

import {
  FREE_WINDOW_HOURS,
  MS_PER_DAY,
  MS_PER_HOUR,
  computeQuitStats,
  dayNumber,
  earliestIso,
  formatMoney,
  yearlySpend,
  freeHoursLeft,
  isInFreeWindow,
  moneySaved,
  slipNote,
  splitDuration,
} from '../utils/quit'
import { totalRestLine } from '../utils/format'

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

  it('restarts only the current run on a slip; that day up to the slip never counts', () => {
    const slip = at(5).toISOString() // 6 Nov 10:00, so 10 h of that day are lost
    const s = computeQuitStats({ quitDate: quit.toISOString(), slipDates: [slip], now: at(7) })
    expect(s.currentRunMs).toBe(2 * MS_PER_DAY)
    expect(s.longestRunMs).toBe(5 * MS_PER_DAY)
    expect(s.totalVapeFreeMs).toBe(7 * MS_PER_DAY - 10 * MS_PER_HOUR)
    expect(s.slipDays).toBe(1)
  })

  it('charges each slip at most one day, also after an early first slip', () => {
    const q = new Date(2026, 10, 1, 9, 0)
    const h = (hours: number) => new Date(q.getTime() + hours * MS_PER_HOUR).toISOString()
    const one = computeQuitStats({
      quitDate: q.toISOString(),
      slipDates: [h(1)],
      now: new Date(h(121)),
    })
    const two = computeQuitStats({
      quitDate: q.toISOString(),
      slipDates: [h(1), h(120)],
      now: new Date(h(121)),
    })
    expect(one.totalVapeFreeMs).toBe(120 * MS_PER_HOUR)
    // Second slip at 09:00 on day 6, an hour ago: midnight to 09:00 does not
    // count, so the total rests at its value at the slip for 8 more hours.
    expect(two.totalVapeFreeMs).toBe(119 * MS_PER_HOUR)
    expect(two.totalRestsForMs).toBe(8 * MS_PER_HOUR)
    expect(two.totalVapeFreeMs).toBeGreaterThanOrEqual(two.currentRunMs)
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

  it('never loses more than one day for slips on the same day', () => {
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [at(4, 1).toISOString(), at(4, 3).toISOString()],
      now: at(10),
    })
    expect(s.slipDays).toBe(1)
    // Midnight to 11:00, then 11:00 to 13:00: 13 h of 5 Nov.
    expect(s.totalVapeFreeMs).toBe(10 * MS_PER_DAY - 13 * MS_PER_HOUR)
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

  it('never goes down: not at a slip, not after several, and money neither', () => {
    const slips = [at(0, 3), at(4, 12), at(5, 9), at(5, 13), at(9, 13.9)]
    let last = -1
    for (let m = 0; m <= 14 * 24 * 60; m += 7) {
      const now = new Date(quit.getTime() + m * 60_000)
      const s = computeQuitStats({
        quitDate: quit.toISOString(),
        slipDates: slips.filter((d) => d <= now).map((d) => d.toISOString()),
        now,
      })
      expect(s.totalVapeFreeMs).toBeGreaterThanOrEqual(last)
      expect(s.totalVapeFreeMs).toBeGreaterThanOrEqual(s.longestRunMs)
      expect(s.totalVapeFreeMs).toBeLessThanOrEqual(m * 60_000)
      last = s.totalVapeFreeMs
    }
  })

  it('is the same the moment before and after a slip, then rests, then grows', () => {
    const slip = at(5) // 10:00, so 10 h of that day do not count
    const stats = (now: Date, slipDates: string[]) =>
      computeQuitStats({ quitDate: quit.toISOString(), slipDates, now })
    const before = stats(slip, [])
    const after = stats(slip, [slip.toISOString()])
    expect(after.totalVapeFreeMs).toBe(before.totalVapeFreeMs)
    expect(after.totalRestsForMs).toBe(10 * MS_PER_HOUR)
    expect(stats(at(5, 9), [slip.toISOString()]).totalVapeFreeMs).toBe(before.totalVapeFreeMs)
    const later = stats(at(5, 11), [slip.toISOString()])
    expect(later.totalVapeFreeMs).toBe(before.totalVapeFreeMs + MS_PER_HOUR)
    expect(later.totalRestsForMs).toBe(0)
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
    // The hour before the slip is lost; the 4 h since it count.
    expect(s.totalVapeFreeMs).toBe(4 * MS_PER_HOUR)
  })
})

describe('the soft word after a slip', () => {
  it('says it that day and the next, then stops', () => {
    const slip = new Date(2026, 10, 6, 23, 30)
    expect(slipNote(slip, new Date(2026, 10, 6, 23, 45))).toBe('You slipped today. It happens.')
    expect(slipNote(slip, new Date(2026, 10, 7, 22, 0))).toBe('You slipped yesterday. It happens.')
    expect(slipNote(slip, new Date(2026, 10, 8, 0, 1))).toBeNull()
    expect(slipNote(null, slip)).toBeNull()
  })

  it('says when the total grows again, only while it rests', () => {
    expect(totalRestLine(0)).toBeNull()
    expect(totalRestLine(20 * 60_000)).toMatch(/within the hour/)
    expect(totalRestLine(9.2 * MS_PER_HOUR)).toMatch(/about 10 hours/)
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

describe('yearlySpend', () => {
  it('stays close to 52 weeks, small amounts too', () => {
    expect([0, 0.5, 1, 5, 49, 300].map(yearlySpend)).toEqual([0, 26, 52, 260, 2500, 16000])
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
  it('shows no cents in a currency that has none', () => {
    expect(formatMoney(50, 'JPY', 'en-US')).toBe('¥50')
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

describe('earliestIso', () => {
  it('picks the earliest valid timestamp and ignores the rest', () => {
    const a = new Date(2026, 10, 1).toISOString()
    const b = new Date(2026, 10, 5).toISOString()
    expect(earliestIso(b, null, a, undefined, 'nonsense')).toBe(a)
    expect(earliestIso(null, undefined)).toBeNull()
  })
})
