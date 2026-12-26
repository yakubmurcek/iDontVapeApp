import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let uuid = 0
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${uuid++}` }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}))

const { useLogsStore } = await import('../store/logsStore')
const { checkInForDay, checkInStreak } = await import('../utils/checkins')
const { dayIndexSince, starCounts } = await import('../utils/dailyLoop')
const { calmStreak } = await import('../utils/notificationPlan')
const { localDateKey, shiftCalendarDays } = await import('../utils/quit')

const realTz = process.env.TZ
function at(tz: string, iso: string): Date {
  process.env.TZ = tz
  const now = new Date(iso)
  vi.setSystemTime(now)
  return now
}
beforeEach(() => {
  vi.useFakeTimers()
  useLogsStore.getState().clearLogs()
})
afterEach(() => vi.useRealTimers())
afterAll(() => {
  if (realTz === undefined) delete process.env.TZ
  else process.env.TZ = realTz
})

describe('flying east after closing the day', () => {
  // Monday 20:00 in New York is already Tuesday 02:00 in Prague.
  it('keeps Monday closed, leaves Tuesday open, and loses neither check-in', () => {
    const monday = at('America/New_York', '2026-12-15T01:00:00Z')
    expect(localDateKey(monday)).toBe('2026-12-14')
    useLogsStore.getState().saveCheckIn(0, 4)

    const tuesday = at('Europe/Prague', '2026-12-15T19:00:00Z')
    expect(localDateKey(tuesday)).toBe('2026-12-15')
    expect(checkInForDay(useLogsStore.getState().logs, tuesday)).toBeUndefined()

    useLogsStore.getState().saveCheckIn(0, 5)
    const { logs } = useLogsStore.getState()
    expect(logs).toHaveLength(2)
    expect(starCounts(logs).closedDays).toBe(2)
    expect(checkInStreak(logs, tuesday)).toBe(2)
    expect(calmStreak(logs, tuesday)).toBe(2)
  })

  it('still replaces a second check-in on the same day', () => {
    at('Europe/Prague', '2026-12-15T18:00:00Z')
    useLogsStore.getState().saveCheckIn(1, 3)
    at('Europe/Prague', '2026-12-15T21:00:00Z')
    useLogsStore.getState().saveCheckIn(2, 2)
    expect(useLogsStore.getState().logs).toHaveLength(1)
  })
})

describe('moving the start date by a day', () => {
  it('never skips or repeats a date when the clocks change', () => {
    process.env.TZ = 'Europe/Prague'
    // Clocks go forward on 2026-03-29: that day has 23 hours.
    const spring = shiftCalendarDays(new Date(2026, 2, 30, 0, 30), -1)
    expect(localDateKey(spring)).toBe('2026-03-29')
    // Clocks go back on 2026-10-25: that day has 25 hours.
    const autumn = shiftCalendarDays(new Date(2026, 9, 25, 0, 30), 1)
    expect(localDateKey(autumn)).toBe('2026-10-26')
  })

  it('crosses New Year', () => {
    process.env.TZ = 'Europe/Prague'
    const start = new Date(2026, 11, 31, 21, 0)
    expect(localDateKey(shiftCalendarDays(start, 1))).toBe('2027-01-01')
    expect(localDateKey(shiftCalendarDays(new Date(2027, 0, 1, 9), -1))).toBe('2026-12-31')
    expect(dayIndexSince(start.toISOString(), new Date(2027, 0, 1, 0, 5))).toBe(2)
  })
})
