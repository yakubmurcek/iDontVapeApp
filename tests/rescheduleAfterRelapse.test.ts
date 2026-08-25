import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RiskWindow } from '@/store/onboardingStore'

// notifications.ts touches expo-notifications at module load (the foreground
// handler) and reads Platform. Mock both so the module can be imported.
vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  AndroidImportance: { HIGH: 'high' },
  SchedulableTriggerInputTypes: {
    DATE: 'date',
    DAILY: 'daily',
    TIME_INTERVAL: 'timeInterval',
  },
  getAllScheduledNotificationsAsync: vi.fn().mockResolvedValue([]),
  cancelAllScheduledNotificationsAsync: vi.fn().mockResolvedValue(undefined),
  cancelScheduledNotificationAsync: vi.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: vi.fn().mockResolvedValue('id'),
}))

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}))

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }))

const { scheduleNotificationAsync } = await import('expo-notifications')

type ScheduledContent = {
  content: { title?: string; body?: string; data?: Record<string, unknown> }
  trigger: { type?: string; hour?: number; minute?: number }
}

const scheduledOfType = (type: string): ScheduledContent[] =>
  (scheduleNotificationAsync as ReturnType<typeof vi.fn>).mock.calls
    .map((call) => call[0] as ScheduledContent)
    .filter((n) => n.content.data?.type === type)

describe('rescheduleAfterRelapse', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('keeps the stored reminder time instead of resetting to 09:00', async () => {
    const { rescheduleAfterRelapse } = await import('../utils/notifications')

    await rescheduleAfterRelapse(new Date(), { reminderTime: '07:30' })

    const [reminder] = scheduledOfType('dailyReminder')
    expect(reminder.trigger).toMatchObject({ hour: 7, minute: 30 })
  })

  it('falls back to 09:00 when no reminder time is given', async () => {
    const { rescheduleAfterRelapse } = await import('../utils/notifications')

    await rescheduleAfterRelapse(new Date())

    const [reminder] = scheduledOfType('dailyReminder')
    expect(reminder.trigger).toMatchObject({ hour: 9, minute: 0 })
  })

  it('leaves the risk-window schedule untouched when the option is omitted', async () => {
    const { rescheduleAfterRelapse } = await import('../utils/notifications')

    await rescheduleAfterRelapse(new Date())

    expect(scheduledOfType('riskWindow')).toHaveLength(0)
  })

  it('clears the risk-window nudge when null is passed', async () => {
    const { rescheduleAfterRelapse } = await import('../utils/notifications')

    await rescheduleAfterRelapse(new Date(), { riskWindow: null })

    expect(scheduledOfType('riskWindow')).toHaveLength(0)
  })

  it('re-schedules the risk-window nudge after a relapse', async () => {
    const { rescheduleAfterRelapse } = await import('../utils/notifications')

    // Evening window (20:00): nudge fires at 19:30.
    const evening: RiskWindow = { label: 'Evening', start: 20, end: 23 }
    await rescheduleAfterRelapse(new Date(), { riskWindow: evening })

    const nudges = scheduledOfType('riskWindow')
    expect(nudges).toHaveLength(1)
    expect(nudges[0].trigger).toMatchObject({ hour: 19, minute: 30 })
  })
})

describe('milestone notification copy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // Milestone titles show on the lock screen, so internal ids like
  // CARDIAC_RATE_NORMALIZING must never appear there. displayName is the
  // human-facing name users actually recognise.
  it('titles alerts with the display name, never the system name', async () => {
    const { scheduleAllUpcomingMilestones } = await import('../utils/notifications')
    const { MILESTONES } = await import('@/constants/milestones')

    // Quit one second ago so every milestone's alert is still in the future.
    await scheduleAllUpcomingMilestones(new Date(Date.now() - 1000))

    const milestones = scheduledOfType('milestone')
    expect(milestones).toHaveLength(MILESTONES.length)
    for (const [index, scheduled] of milestones.entries()) {
      const milestone = MILESTONES[index]
      expect(scheduled.content.title).not.toContain(milestone.systemName)
      expect(scheduled.content.body).not.toContain(milestone.systemName)
      expect(scheduled.content.title).toContain(milestone.displayName)
    }
  })
})
