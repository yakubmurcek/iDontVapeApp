/**
 * Rebuild the notification schedule from the current stores. Call after
 * anything that moves it: a slip, a new quit date, a reminder time or risk
 * window change, turning notifications on or off.
 *
 * Runs one at a time. Every schedule step cancels its type and then
 * schedules, so two overlapping runs (quick taps on the reminder chips) could
 * each cancel before the other scheduled and leave duplicates. Calls made
 * while a run is in flight collapse into one more run that reads the latest
 * state.
 */
import { useSettingsStore } from '@/store/settingsStore'
import { getRunStartDate, getSlipDates, useUserStore } from '@/store/userStore'
import { initializeNotificationBootstrap } from '@/utils/notificationBootstrap'
import { cancelAllNotifications } from '@/utils/notifications'

async function runSync(): Promise<void> {
  const settings = useSettingsStore.getState()
  const user = useUserStore.getState()
  if (!settings.notificationsEnabled) {
    await cancelAllNotifications().catch(() => {})
    return
  }
  await initializeNotificationBootstrap({
    notificationsEnabled: settings.notificationsEnabled,
    reminderTime: settings.dailyReminderTime,
    riskWindow: user.riskWindow,
    runStart: user.hasCompletedOnboarding ? getRunStartDate(user.quitDate, getSlipDates()) : null,
  })
}

let tail: Promise<void> = Promise.resolve()
let latestTicket = 0

export function syncNotifications(): Promise<void> {
  const ticket = ++latestTicket
  tail = tail.then(() => (ticket === latestTicket ? runSync() : undefined)).catch(() => {})
  return tail
}
