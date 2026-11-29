import { clearLegacyScheduleOnce, getPermissionGranted, scheduleAll } from '@/utils/notifications'
import type { ScheduleInput } from '@/utils/notifications'

export interface NotificationBootstrapSettings extends ScheduleInput {
  notificationsEnabled: boolean
}

/**
 * Cold start, settings change, slip: bring the schedule in line with the
 * profile. Never shows the permission prompt; that is asked once, after the
 * first check-in, where the user can see why.
 */
export async function initializeNotificationBootstrap(
  settings: NotificationBootstrapSettings,
): Promise<void> {
  try {
    await clearLegacyScheduleOnce()
    if (!settings.notificationsEnabled) return
    if (!(await getPermissionGranted())) return
    await scheduleAll(settings)
  } catch (error) {
    if (__DEV__) console.error('[notifications] bootstrap failed:', error)
  }
}
