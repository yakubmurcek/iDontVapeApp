import { beforeEach, describe, expect, it, vi } from 'vitest'

const clearLegacyScheduleOnce = vi.fn()
const getPermissionGranted = vi.fn()
const scheduleAll = vi.fn()
const forgetPendingPlan = vi.fn()
const cancelAllNotifications = vi.fn()

vi.mock('@/utils/notifications', () => ({
  cancelAllNotifications,
  clearLegacyScheduleOnce,
  forgetPendingPlan,
  getPermissionGranted,
  scheduleAll,
}))

const base = {
  reminderTime: '20:00',
  riskWindow: null,
  runStart: new Date('2026-11-20T10:00:00Z'),
  onboardedAt: '2026-11-20T10:00:00Z',
  programStartedAt: '2026-11-20T10:00:00Z',
  until: null,
  closedToday: false,
}

describe('initializeNotificationBootstrap', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    clearLegacyScheduleOnce.mockResolvedValue(undefined)
  })

  it('clears the old schedule even when notifications are off, and schedules nothing', async () => {
    const { initializeNotificationBootstrap } = await import('../utils/notificationBootstrap')
    await initializeNotificationBootstrap({ ...base, notificationsEnabled: false })
    expect(clearLegacyScheduleOnce).toHaveBeenCalledTimes(1)
    expect(getPermissionGranted).not.toHaveBeenCalled()
    expect(scheduleAll).not.toHaveBeenCalled()
  })

  it('never prompts: without permission it schedules nothing and clears the old plan', async () => {
    getPermissionGranted.mockResolvedValue(false)
    const { initializeNotificationBootstrap } = await import('../utils/notificationBootstrap')
    await initializeNotificationBootstrap({ ...base, notificationsEnabled: true })
    expect(scheduleAll).not.toHaveBeenCalled()
    expect(cancelAllNotifications).toHaveBeenCalledTimes(1)
  })

  it('schedules everything when enabled and permitted', async () => {
    getPermissionGranted.mockResolvedValue(true)
    const { initializeNotificationBootstrap } = await import('../utils/notificationBootstrap')
    await initializeNotificationBootstrap({ ...base, notificationsEnabled: true })
    expect(scheduleAll).toHaveBeenCalledWith(expect.objectContaining({ reminderTime: '20:00' }))
  })

  it('swallows failures', async () => {
    clearLegacyScheduleOnce.mockRejectedValue(new Error('storage'))
    const { initializeNotificationBootstrap } = await import('../utils/notificationBootstrap')
    await expect(
      initializeNotificationBootstrap({ ...base, notificationsEnabled: true }),
    ).resolves.toBeUndefined()
  })

  it('forgets the pending plan when iOS permission is off, so it is never reported as sent', async () => {
    getPermissionGranted.mockResolvedValue(false)
    const { initializeNotificationBootstrap } = await import('../utils/notificationBootstrap')
    await initializeNotificationBootstrap({ ...base, notificationsEnabled: true })
    expect(forgetPendingPlan).toHaveBeenCalledWith(true)
    expect(scheduleAll).not.toHaveBeenCalled()
  })
})
