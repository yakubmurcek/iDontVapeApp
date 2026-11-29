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
const { TIMELINE } = await import('@/constants/timeline')

type Scheduled = {
  content: { title?: string; body?: string; data?: Record<string, unknown> }
  trigger: { type?: string; hour?: number; minute?: number; date?: Date }
}
const scheduled = (): Scheduled[] =>
  (Notifications.scheduleNotificationAsync as ReturnType<typeof vi.fn>).mock.calls.map(
    (c) => c[0] as Scheduled,
  )
const ofType = (type: string) => scheduled().filter((n) => n.content.data?.type === type)

describe('scheduleAll', () => {
  beforeEach(() => vi.clearAllMocks())

  it('schedules the check-in reminder at the chosen time, routed to the check-in', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    await scheduleAll({ runStart: new Date(), reminderTime: '21:30', riskWindow: null })
    const [reminder] = ofType('checkInReminder')
    expect(reminder.trigger).toMatchObject({ hour: 21, minute: 30 })
    expect(reminder.content.data?.screen).toBe('checkin')
    expect(ofType('riskWindow')).toHaveLength(0)
  })

  it('nudges 30 minutes before the craving window, routed to SOS', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    const evening: RiskWindow = { label: 'Evening', start: 18, end: 22 }
    await scheduleAll({ runStart: new Date(), reminderTime: '20:00', riskWindow: evening })
    const [nudge] = ofType('riskWindow')
    expect(nudge.trigger).toMatchObject({ hour: 17, minute: 30 })
    expect(nudge.content.data?.screen).toBe('sos')
  })

  it('floors a morning nudge at 6am', async () => {
    const { scheduleRiskWindowNudge } = await import('../utils/notifications')
    await scheduleRiskWindowNudge({ label: 'Morning', start: 5, end: 11 })
    expect(ofType('riskWindow')[0].trigger).toMatchObject({ hour: 6, minute: 0 })
  })

  it('pushes only future stages of a day or more, with the sourced copy', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    const runStart = new Date(Date.now() - 50 * 3600 * 1000) // 50 h in
    await scheduleAll({ runStart, reminderTime: '20:00', riskWindow: null })
    const stages = ofType('stage')
    const expected = TIMELINE.filter((s) => s.hours >= 50)
    expect(stages.map((s) => s.content.data?.stageId)).toEqual(expected.map((s) => s.id))
    expect(stages[0].content.title).toBe(expected[0].title)
  })

  it('cancels stage and anniversary pushes when there is no run', async () => {
    const { scheduleAll } = await import('../utils/notifications')
    await scheduleAll({ runStart: null, reminderTime: '20:00', riskWindow: null })
    expect(ofType('stage')).toHaveLength(0)
    expect(ofType('anniversary')).toHaveLength(0)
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
