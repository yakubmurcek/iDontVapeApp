import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RiskWindow } from '@/store/onboardingStore'

// notifications.ts touches expo-notifications at module load and reads
// Platform; mock both so the module can be imported in node.
vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  AndroidImportance: { HIGH: 'high' },
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily', TIME_INTERVAL: 'timeInterval' },
  getAllScheduledNotificationsAsync: vi.fn().mockResolvedValue([]),
  cancelAllScheduledNotificationsAsync: vi.fn().mockResolvedValue(undefined),
  cancelScheduledNotificationAsync: vi.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: vi.fn().mockResolvedValue('id'),
}))

const storage = new Map<string, string>()
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (k: string) => storage.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => void storage.set(k, v)),
  },
}))

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }))

const Notifications = await import('expo-notifications')

type Scheduled = {
  content: { title?: string; body?: string; data?: Record<string, unknown> }
  trigger: { type?: string; hour?: number; minute?: number; date?: Date }
}
const scheduled = (): Scheduled[] =>
  (Notifications.scheduleNotificationAsync as ReturnType<typeof vi.fn>).mock.calls.map(
    (c) => c[0] as Scheduled,
  )
const ofType = (type: string) => scheduled().filter((n) => n.content.data?.type === type)

const base = {
  reminderTime: '21:30',
  riskWindow: null as RiskWindow | null,
  onboardedAt: new Date().toISOString(),
  motivation: '',
  until: null as Date | null,
  closedToday: false,
}

describe('scheduleAll', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    storage.clear()
  })

  it('replaces the whole schedule with dated pushes from the plan', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    await scheduleAll({ ...base, runStart: new Date() })
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1)
    expect(scheduled().length).toBeGreaterThan(0)
    for (const n of scheduled()) {
      expect(n.trigger.type).toBe('date')
      expect(n.trigger.date!.getTime()).toBeGreaterThan(Date.now())
    }
  })

  it('schedules the evening close at the chosen time, routed to the check-in', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    await scheduleAll({ ...base, runStart: new Date() })
    const closes = ofType('checkInReminder')
    expect(closes.length).toBeGreaterThan(0)
    for (const c of closes) {
      expect(c.trigger.date!.getHours()).toBe(21)
      expect(c.trigger.date!.getMinutes()).toBe(30)
      expect(c.content.data?.screen).toBe('checkin')
    }
    expect(ofType('riskWindow')).toHaveLength(0)
  })

  it('heads up 30 minutes before the craving window, routed to SOS', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    const evening: RiskWindow = { label: 'Evening', start: 18, end: 22 }
    await scheduleAll({ ...base, runStart: new Date(), riskWindow: evening })
    const [nudge] = ofType('riskWindow')
    expect(nudge.trigger.date!.getHours()).toBe(17)
    expect(nudge.trigger.date!.getMinutes()).toBe(30)
    expect(nudge.content.data?.screen).toBe('sos')
  })

  it('remembers what went out today, so a later open keeps the daily cap', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const start = new Date(2026, 11, 1, 14, 0)
      vi.setSystemTime(start)
      const evening: RiskWindow = { label: 'Evening', start: 18, end: 22 }
      const input = {
        ...base,
        runStart: start,
        onboardedAt: start.toISOString(),
        riskWindow: evening,
      }
      await scheduleAll(input)
      const day2 = (n: Scheduled) => n.trigger.date!.getDate() === 2
      const firstDay2 = scheduled().filter(day2)
      expect(firstDay2).toHaveLength(2)
      const morning = firstDay2[0].trigger.date!

      // The morning push fires; its tap opens the app half an hour later.
      vi.clearAllMocks()
      vi.setSystemTime(new Date(morning.getTime() + 30 * 60 * 1000))
      await scheduleAll(input)
      expect(scheduled().filter(day2)).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('schedules nothing without a run', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    await scheduleAll({ ...base, runStart: null })
    expect(scheduled()).toHaveLength(0)
  })

  it('schedules nothing past the deadline', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    const until = new Date(Date.now() + 24 * 3600 * 1000)
    await scheduleAll({ ...base, runStart: new Date(), until })
    for (const n of scheduled()) expect(n.trigger.date!.getTime()).toBeLessThan(until.getTime())
  })
})

describe('clearLegacyScheduleOnce', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    storage.clear()
  })

  it('cancels everything the first time only', async () => {
    const { clearLegacyScheduleOnce } = await import('../utils/notifications')
    await clearLegacyScheduleOnce()
    await clearLegacyScheduleOnce()
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1)
  })
})

describe('parseTimeString', () => {
  it('reads HH:MM and falls back to 20:00', async () => {
    const { parseTimeString } = await import('../utils/notifications')
    expect(parseTimeString('07:05')).toEqual({ hour: 7, minute: 5 })
    expect(parseTimeString('00:00')).toEqual({ hour: 0, minute: 0 })
    expect(parseTimeString('junk')).toEqual({ hour: 20, minute: 0 })
  })
})
