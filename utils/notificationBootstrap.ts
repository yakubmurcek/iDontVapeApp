import {
  cancelAllNotifications,
  clearLegacyScheduleOnce,
  forgetPendingPlan,
  getPermissionGranted,
  scheduleAll,
} from '@/utils/notifications'
import type { ScheduleInput } from '@/utils/notifications'

export interface NotificationBootstrapSettings extends ScheduleInput {
  notificationsEnabled: boolean
}

/**
 * Cold start, settings change, slip: bring the schedule in line with the
 * profile. Never shows the permission prompt; that is asked at the end of
 * onboarding, right after "Commit to today" (with the first check-in as the
 * fallback for anyone who said "Not now"), where the user can see why.
 */
export async function initializeNotificationBootstrap(
  settings: NotificationBootstrapSettings,
): Promise<void> {
  try {
    await clearLegacyScheduleOnce()
    if (!settings.notificationsEnabled) return
    if (!(await getPermissionGranted())) {
      // iOS will not show what is scheduled; keep it out of `notification_sent`.
      await forgetPendingPlan(true)
      // And off the phone: allowed again later, an old plan would come through,
      // with days a slip has since ended.
      await cancelAllNotifications()
      return
    }
    await scheduleAll(settings)
  } catch (error) {
    if (__DEV__) console.error('[notifications] bootstrap failed:', error)
  }
}
