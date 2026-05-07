import type { RiskWindow } from '@/store/onboardingStore'
import {
  parseTimeString,
  requestPermissions,
  scheduleAllUpcomingMilestones,
  scheduleAnniversaryAlerts,
  scheduleDailyReminder,
  scheduleInactivityWarning,
  scheduleReactivationPush,
  scheduleRiskWindowNudge,
} from '@/utils/notifications'

interface NotificationBootstrapSettings {
  notificationsEnabled: boolean
  dailyReminderTime: string
  quitDate?: Date | null
  /** User's stated high-risk window. Omit to leave whatever was previously
   *  scheduled untouched. Pass `null` to clear an existing schedule. */
  riskWindow?: RiskWindow | null
}

export async function initializeNotificationBootstrap(
  settings: NotificationBootstrapSettings,
): Promise<void> {
  if (!settings.notificationsEnabled) return

  try {
    const granted = await requestPermissions()
    if (!granted) return

    await scheduleInactivityWarning()
    // Reactivation push rides on every bootstrap: cancelled + rescheduled on
    // each app open, so it only ever fires during a real 7-day absence.
    await scheduleReactivationPush()
    const { hour, minute } = parseTimeString(settings.dailyReminderTime)
    await scheduleDailyReminder(hour, minute)
    if (settings.quitDate) {
      await scheduleAllUpcomingMilestones(settings.quitDate)
      await scheduleAnniversaryAlerts(settings.quitDate)
    }
    // `undefined` means caller didn't ask us to touch the risk-window
    // schedule. `null` means actively clear it. Anything else (re)schedules.
    if (settings.riskWindow !== undefined) {
      await scheduleRiskWindowNudge(settings.riskWindow)
    }
  } catch (error) {
    if (__DEV__) console.error('[notifications] bootstrap failed:', error)
  }
}
