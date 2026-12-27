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
 *
 * Pushes never land on the paywall: without an active subscription nothing
 * is scheduled past the end of the free window (`pushDeadline`). The root
 * layout re-syncs when the subscription status changes, so a purchase re-arms
 * the full schedule and an expiry trims it.
 */
import { useLogsStore } from '@/store/logsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { getRunStartDate, getSlipDates, useUserStore } from '@/store/userStore'
import { checkInForDay } from '@/utils/checkins'
import { initializeNotificationBootstrap } from '@/utils/notificationBootstrap'
import { calmStreak, pushDeadline } from '@/utils/notificationPlan'
import { cancelAllNotifications } from '@/utils/notifications'

async function runSync(): Promise<void> {
  const settings = useSettingsStore.getState()
  const user = useUserStore.getState()
  if (!settings.notificationsEnabled) {
    await cancelAllNotifications().catch(() => {})
    return
  }
  const now = new Date()
  const logs = useLogsStore.getState().logs
  const entitled = useSubscriptionStore.getState().status === 'ACTIVE'
  await initializeNotificationBootstrap({
    notificationsEnabled: settings.notificationsEnabled,
    reminderTime: settings.dailyReminderTime,
    riskWindow: user.riskWindow,
    runStart: user.hasCompletedOnboarding ? getRunStartDate(user.quitDate, getSlipDates()) : null,
    onboardedAt: user.onboardedAt,
    programStartedAt: user.programStartedAt,
    quitDate: user.quitDate,
    hasSpend: user.weeklySpend > 0,
    until: pushDeadline(entitled, user.onboardedAt, now),
    closedToday: Boolean(checkInForDay(logs, now)),
    calmStreak: calmStreak(logs, now),
  })
}

let tail: Promise<void> = Promise.resolve()
let latestTicket = 0

export function syncNotifications(): Promise<void> {
  const ticket = ++latestTicket
  tail = tail.then(() => (ticket === latestTicket ? runSync() : undefined)).catch(() => {})
  return tail
}
