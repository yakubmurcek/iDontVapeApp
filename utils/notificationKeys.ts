/** What utils/notifications.ts remembers about past reminders; "Reset all data" deletes it. */
export const NOTIFICATION_KEYS = {
  planned: 'notificationPlannedTimes',
  lastHandled: 'lastHandledNotificationDate',
} as const
