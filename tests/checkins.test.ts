import { describe, expect, it } from 'vitest'

import type { VapingLog } from '../store/logsStore'
import { checkInForDay, checkInStreak, cravingSeries, lastWorkingTactic } from '../utils/checkins'

const day = (d: number, h = 12) => new Date(2026, 10, d, h, 0, 0)
let n = 0
const log = (entry: Partial<VapingLog> & Pick<VapingLog, 'entryType'>, at: Date): VapingLog => ({
  id: String(n++),
  timestamp: at.toISOString(),
  ...entry,
})

// Newest first, like the store.
const logs: VapingLog[] = [
  log({ entryType: 'checkIn', cravings: 1, mood: 4 }, day(10, 21)),
  log({ entryType: 'cravingResisted', tactic: 'A walk' }, day(10, 15)),
  log({ entryType: 'cravingResisted' }, day(10, 16)),
  log({ entryType: 'checkIn', cravings: 3, mood: 2 }, day(9, 22)),
  log({ entryType: 'checkIn', cravings: 2, mood: 3 }, day(7, 20)),
  log({ entryType: 'cravingResisted', tactic: 'Cold water' }, day(7, 10)),
]

describe('checkInForDay', () => {
  it('finds the check-in on that local day only', () => {
    expect(checkInForDay(logs, day(10, 8))?.cravings).toBe(1)
    expect(checkInForDay(logs, day(8))).toBeUndefined()
  })
})

describe('cravingSeries', () => {
  it('returns one entry per day, oldest first, null where nothing was logged', () => {
    const s = cravingSeries(logs, 4, day(10, 23))
    expect(s.map((d) => d.bucket)).toEqual([2, null, 3, 1])
    expect(s).toHaveLength(4)
    expect(s[3].dateKey).toBe('2026-11-10')
  })
})

describe('lastWorkingTactic', () => {
  it('returns the newest named tactic', () => {
    expect(lastWorkingTactic(logs)).toBe('A walk')
    expect(lastWorkingTactic([])).toBeUndefined()
  })
})

describe('checkInStreak', () => {
  it('counts back from today, or from yesterday if today is still open', () => {
    expect(checkInStreak(logs, day(10, 23))).toBe(2)
    expect(checkInStreak(logs, day(11, 9))).toBe(2)
    expect(checkInStreak(logs, day(12, 9))).toBe(0)
  })
})

describe('cravingTrend', () => {
  it('needs four check-ins, then compares older and newer halves', async () => {
    const { cravingTrend } = await import('../utils/checkins')
    const day = (bucket: 0 | 1 | 2 | 3 | null, i: number) => ({
      dateKey: `d${i}`,
      weekday: 'M',
      bucket,
    })
    expect(cravingTrend([day(3, 0), day(2, 1), day(1, 2)])).toBeNull()
    expect(cravingTrend([day(3, 0), day(3, 1), day(null, 2), day(1, 3), day(0, 4)])).toBe('down')
    expect(cravingTrend([day(0, 0), day(0, 1), day(2, 2), day(3, 3)])).toBe('up')
    expect(cravingTrend([day(1, 0), day(1, 1), day(1, 2), day(1, 3)])).toBe('flat')
  })
})

describe('topTrigger', () => {
  it('counts slips and beaten cravings in the window', async () => {
    const { topTrigger } = await import('../utils/checkins')
    const now = new Date(2026, 10, 20)
    const recent = new Date(2026, 10, 18)
    const old = new Date(2026, 8, 1)
    const entries = [
      log({ entryType: 'relapse', trigger: 'alcohol' }, recent),
      log({ entryType: 'cravingResisted', trigger: 'alcohol' }, recent),
      log({ entryType: 'cravingResisted', trigger: 'stress' }, recent),
      log({ entryType: 'cravingResisted', trigger: 'stress' }, old),
      log({ entryType: 'cravingResisted', trigger: 'stress' }, old),
    ]
    expect(topTrigger(entries, 30, now)).toEqual({ trigger: 'alcohol', count: 2 })
    expect(topTrigger([], 30, now)).toBeNull()
  })
})
