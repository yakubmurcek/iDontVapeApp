import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let uuid = 0
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${uuid++}` }))
vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}))

const { stampCheckInDays, stampSlipDayStarts, useLogsStore } = await import('../store/logsStore')
const { useUserStore } = await import('../store/userStore')
const { checkInForDay, checkInStreak } = await import('../utils/checkins')
const { checkInDay, dayIndexSince, starCounts } = await import('../utils/dailyLoop')
const { calmStreak } = await import('../utils/notificationPlan')
const { computeQuitStats, localDateKey, nowIncluding, shiftCalendarDays, slipNote } =
  await import('../utils/quit')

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

describe('check-ins saved before the day was stored with them', () => {
  const legacy = (iso: string) => ({ id: iso, timestamp: iso, entryType: 'checkIn' as const })

  it("are not replaced by the next day's after flying east", () => {
    // Monday 20:00 in New York; Tuesday evening in Prague.
    at('Europe/Prague', '2026-12-15T19:00:00Z')
    useLogsStore.setState({ logs: [legacy('2026-12-15T01:00:00Z')] })
    useLogsStore.getState().saveCheckIn(0, 5)
    expect(useLogsStore.getState().logs).toHaveLength(2)
  })

  it('get their day on the first load, except the last hours, which a flight may have moved', () => {
    const now = at('America/New_York', '2026-12-16T12:00:00Z')
    const old = legacy('2026-12-11T01:00:00Z') // the 10th in New York
    const recent = legacy('2026-12-16T01:00:00Z')
    const slip = { ...legacy('2026-12-11T02:00:00Z'), entryType: 'relapse' as const }
    expect(stampCheckInDays([recent, slip, old], now)).toEqual([
      recent,
      slip,
      { ...old, day: '2026-12-10' },
    ])
  })
})

describe('closing the day after midnight', () => {
  const day = (iso: string, onboardedAt: string | null = '2026-12-01T10:00:00Z') =>
    localDateKey(checkInDay(at('Europe/Prague', iso), onboardedAt))

  it('closes the evening that just ended, until 4 in the morning', () => {
    expect(day('2026-12-15T23:30:00Z')).toBe('2026-12-15') // 00:30 on the 16th
    expect(day('2026-12-16T02:59:00Z')).toBe('2026-12-15')
    expect(day('2026-12-16T03:00:00Z')).toBe('2026-12-16') // 04:00
    expect(day('2026-12-31T23:30:00Z')).toBe('2026-12-31') // New Year's night
  })

  it('never goes back past the first day', () => {
    expect(day('2026-12-15T23:30:00Z', '2026-12-15T23:10:00Z')).toBe('2026-12-16')
  })

  it('leaves the new day open for its own evening', () => {
    const night = at('Europe/Prague', '2026-12-15T23:30:00Z')
    useLogsStore.getState().saveCheckIn(1, 3, checkInDay(night, null))
    expect(checkInForDay(useLogsStore.getState().logs, night)).toBeUndefined()
    const evening = at('Europe/Prague', '2026-12-16T19:00:00Z')
    useLogsStore.getState().saveCheckIn(0, 5)
    expect(useLogsStore.getState().logs).toHaveLength(2)
    expect(checkInStreak(useLogsStore.getState().logs, evening)).toBe(2)
  })
})

describe('moving the start date by a day', () => {
  it('moves the stored date by the calendar when the clocks change', () => {
    at('Europe/Prague', '2026-11-20T12:00:00Z')
    useUserStore.getState().setQuitDate(new Date(2026, 9, 25, 0, 30))
    useUserStore.getState().moveQuitDate(1)
    expect(localDateKey(new Date(useUserStore.getState().quitDate!))).toBe('2026-10-26')
    useUserStore.getState().setQuitDate(new Date(2026, 2, 30, 0, 30))
    useUserStore.getState().moveQuitDate(-1)
    expect(localDateKey(new Date(useUserStore.getState().quitDate!))).toBe('2026-03-29')
  })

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

describe('flying after a slip', () => {
  const quitDate = '2026-11-01T08:00:00Z'
  const total = (tz: string) => {
    const now = at(tz, '2026-11-25T12:00:00Z')
    const slipDates = useLogsStore
      .getState()
      .logs.filter((l) => l.entryType === 'relapse')
      .map((l) => ({ at: l.timestamp, dayStart: l.dayStart }))
    return computeQuitStats({ quitDate, slipDates, now })
  }

  it('keeps the total and the slip days the same in every time zone', () => {
    for (const day of ['05', '10', '15']) {
      at('Europe/Prague', `2026-11-${day}T09:00:00Z`)
      useLogsStore.getState().addLog('relapse')
    }
    const home = total('Europe/Prague')
    // 10:00 in Prague: ten hours of each of the three days do not count.
    expect(home.totalVapeFreeMs).toBe((24 * 24 + 4 - 30) * 3_600_000)
    expect(total('Asia/Tokyo')).toEqual(home)
    expect(total('America/New_York')).toEqual(home)
  })

  it('stamps older slips once and leaves everything else alone', () => {
    at('Europe/Prague', '2026-11-25T12:00:00Z')
    const slip = { id: 's', timestamp: '2026-11-10T09:00:00.000Z', entryType: 'relapse' as const }
    const craving = { ...slip, id: 'c', entryType: 'cravingResisted' as const }
    const stamped = stampSlipDayStarts([slip, craving])
    expect(stamped).toEqual([{ ...slip, dayStart: '2026-11-09T23:00:00.000Z' }, craving])
    at('Asia/Tokyo', '2026-11-26T12:00:00Z')
    expect(stampSlipDayStarts(stamped)).toEqual(stamped)
  })

  it('ignores a stored midnight that cannot belong to the slip', () => {
    const now = at('Europe/Prague', '2026-11-25T12:00:00Z')
    const slip = '2026-11-10T09:00:00.000Z'
    const good = computeQuitStats({ quitDate, slipDates: [slip], now })
    for (const dayStart of ['nonsense', '2026-11-01T00:00:00Z', '2026-11-11T00:00:00Z']) {
      expect(computeQuitStats({ quitDate, slipDates: [{ at: slip, dayStart }], now })).toEqual(good)
    }
  })
})

describe('a slip saved between two ticks of the screen clock', () => {
  it('counts at once', () => {
    const tick = at('Europe/Prague', '2026-11-10T09:00:00Z')
    const slip = '2026-11-10T09:00:03.000Z'
    const now = nowIncluding(tick, [slip])
    const stats = computeQuitStats({
      quitDate: '2026-11-01T08:00:00Z',
      slipDates: [slip],
      now,
    })
    expect(stats).toMatchObject({ slipDays: 1, currentRunMs: 0 })
    expect(slipNote(new Date(slip), now)).toBe('You slipped today. It happens.')
  })

  it('leaves the clock alone for older events and for another clock', () => {
    const tick = new Date('2026-11-10T09:00:00Z')
    expect(nowIncluding(tick, [null, '2026-11-09T09:00:00Z', '2026-11-12T09:00:00Z'])).toBe(tick)
  })
})
