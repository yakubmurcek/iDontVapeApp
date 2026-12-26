import { describe, expect, it, vi } from 'vitest'
import { performAppReset } from '../utils/appResetCore'

describe('performAppReset', () => {
  it('clears all persisted app state, analytics identity, and cancels notifications', async () => {
    const clearUserData = vi.fn()
    const clearLogs = vi.fn()
    const removeLegacyStorage = vi.fn().mockResolvedValue(undefined)
    const resetSettings = vi.fn()
    const resetOnboarding = vi.fn()
    const resetAnalytics = vi.fn()
    const cancelNotifications = vi.fn().mockResolvedValue(undefined)

    await performAppReset({
      clearUserData,
      clearLogs,
      removeLegacyStorage,
      resetSettings,
      resetOnboarding,
      cancelNotifications,
      resetAnalytics,
    })

    expect(clearUserData).toHaveBeenCalledTimes(1)
    expect(clearLogs).toHaveBeenCalledTimes(1)
    expect(removeLegacyStorage).toHaveBeenCalledTimes(1)
    expect(resetSettings).toHaveBeenCalledTimes(1)
    expect(resetOnboarding).toHaveBeenCalledTimes(1)
    expect(resetAnalytics).toHaveBeenCalledTimes(1)
    expect(cancelNotifications).toHaveBeenCalledTimes(1)
  })

  it('still cancels the reminders when removing old storage fails', async () => {
    const cancelNotifications = vi.fn().mockResolvedValue(undefined)
    await expect(
      performAppReset({
        clearUserData: vi.fn(),
        clearLogs: vi.fn(),
        removeLegacyStorage: vi.fn().mockRejectedValue(new Error('storage')),
        resetSettings: vi.fn(),
        resetOnboarding: vi.fn(),
        cancelNotifications,
        resetAnalytics: vi.fn(),
      }),
    ).rejects.toThrow('storage')
    expect(cancelNotifications).toHaveBeenCalledTimes(1)
  })
})
