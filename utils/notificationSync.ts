/**
 * Rebuild the notification schedule from the current stores. Call after
 * anything that moves it: a slip, a new quit date, a reminder time or risk
 * window change, turning notifications on.
 */
import { useSettingsStore } from '@/store/settingsStore'
import { getRunStartDate, getSlipDates, useUserStore } from '@/store/userStore'
import { initializeNotificationBootstrap } from '@/utils/notificationBootstrap'

export function syncNotifications(): Promise<void> {
  const settings = useSettingsStore.getState()
  const user = useUserStore.getState()
  return initializeNotificationBootstrap({
    notificationsEnabled: settings.notificationsEnabled,
    reminderTime: settings.dailyReminderTime,
    riskWindow: user.riskWindow,
    runStart: user.hasCompletedOnboarding ? getRunStartDate(user.quitDate, getSlipDates()) : null,
  })
}
