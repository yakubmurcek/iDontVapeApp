import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { VapingLog } from '../store/logsStore'
import { checkInStreak, cravingSeries } from '../utils/checkins'

// Clocks go back in Prague on 25 Oct 2026 (03:00 -> 02:00), so that day is
// 25 hours long. Stepping back by 24 h from 23:30 lands on the same date.
const originalTz = process.env.TZ
beforeAll(() => {
  process.env.TZ = 'Europe/Prague'
})
afterAll(() => {
  process.env.TZ = originalTz
})

const checkIn = (y: number, m: number, d: number): VapingLog =>
  ({
    id: `${y}-${m}-${d}`,
    timestamp: new Date(y, m, d, 21, 0).toISOString(),
    entryType: 'checkIn',
    cravings: 1,
    mood: 3,
  }) as VapingLog

describe('day stepping across daylight saving', () => {
  it('gives one entry per calendar day on the 25 hour day', () => {
    const now = new Date(2026, 9, 25, 23, 30)
    const keys = cravingSeries([], 3, now).map((d) => d.dateKey)
    expect(keys).toEqual(['2026-10-23', '2026-10-24', '2026-10-25'])
  })

  it('counts the streak by calendar day', () => {
    const now = new Date(2026, 9, 25, 23, 30)
    const logs = [checkIn(2026, 9, 25), checkIn(2026, 9, 24)]
    expect(checkInStreak(logs, now)).toBe(2)
  })
})

describe('slip cost across daylight saving', () => {
  it('never charges more than one day on the 25 hour day', async () => {
    const { computeQuitStats, MS_PER_DAY } = await import('../utils/quit')
    const quit = new Date(2026, 9, 20, 9, 0)
    const slip = new Date(2026, 9, 25, 23, 30)
    const now = new Date(2026, 9, 26, 9, 0)
    const s = computeQuitStats({
      quitDate: quit.toISOString(),
      slipDates: [slip.toISOString()],
      now,
    })
    // Counted time = the total minus what it still rests.
    const counted = s.totalVapeFreeMs - s.totalRestsForMs
    expect(now.getTime() - quit.getTime() - counted).toBe(MS_PER_DAY)
    expect(s.totalVapeFreeMs).toBe(slip.getTime() - quit.getTime())
  })
})
