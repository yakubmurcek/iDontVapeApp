/**
 * Notification Service - Scheduling and managing push notifications
 */

import { RecoveryMilestone, MILESTONES, isMilestoneAchieved } from '@/constants/milestones'
import type { RiskWindow } from '@/store/onboardingStore'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

// Configure notification handler for foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

/**
 * Request notification permissions for local scheduling
 */
export async function requestPermissions(): Promise<boolean> {
  const { status: existingStatus } = await Notifications.getPermissionsAsync()
  let finalStatus = existingStatus

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }

  if (finalStatus !== 'granted') {
    return false
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Bio-Twin Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00F0FF',
    })
  }

  return true
}

/**
 * Schedule a notification for when a milestone will be reached
 */
export async function scheduleMilestoneAlert(
  milestone: RecoveryMilestone,
  quitDate: Date,
): Promise<string | null> {
  const targetTime = new Date(quitDate.getTime() + milestone.hoursRequired * 3600000)

  // Don't schedule if already in the past
  if (targetTime.getTime() <= Date.now()) return null

  // Use DATE trigger so long-horizon alerts (e.g. 1 week, 3 months) fire at the
  // correct wall-clock time even if the device sleeps or reboots between now
  // and then. TIME_INTERVAL drifts while the device is asleep.
  //
  // Copy uses displayName only: systemName is an internal id (CARDIAC_RATE_NORMALIZING)
  // and this title shows on the lock screen where anyone can read it.
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: `You hit ${milestone.displayName}`,
      body: 'One more sign your body is healing. Tap to see the update.',
      data: { type: 'milestone', milestoneId: milestone.id },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: targetTime,
    },
  })

  return id
}

/**
 * Schedule notifications for all upcoming milestones. Skips milestones that already
 * have a pending notification so repeat bootstraps (onboarding, toggle-on, relaunch)
 * don't stack duplicate alerts.
 */
export async function scheduleAllUpcomingMilestones(quitDate: Date): Promise<void> {
  const hoursSinceQuit = (Date.now() - quitDate.getTime()) / 3600000
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  const alreadyScheduled = new Set(
    scheduled
      .filter((n) => n.content.data?.type === 'milestone')
      .map((n) => n.content.data?.milestoneId as string | undefined)
      .filter((id): id is string => typeof id === 'string'),
  )

  for (const milestone of MILESTONES) {
    if (alreadyScheduled.has(milestone.id)) continue
    if (!isMilestoneAchieved(milestone, hoursSinceQuit)) {
      await scheduleMilestoneAlert(milestone, quitDate)
    }
  }
}

/**
 * Schedule a daily check-in reminder
 */
export async function scheduleDailyReminder(hour: number = 9, minute: number = 0): Promise<void> {
  // Cancel existing daily reminders first
  await cancelNotificationsByType('dailyReminder')

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Time for your daily check-in',
      body: 'One quick scan shows how your body is healing.',
      data: { type: 'dailyReminder', screen: 'scan' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  })
}

/**
 * Schedule an inactivity warning (48 hours from now)
 */
export async function scheduleInactivityWarning(): Promise<void> {
  // Cancel existing inactivity warnings
  await cancelNotificationsByType('inactivity')

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Time for a check-in?',
      body: 'Missed a couple of days. A quick scan picks up right where you left off.',
      data: { type: 'inactivity', screen: 'scan' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 48 * 3600, // 48 hours
    },
  })
}

/**
 * Schedule a streak-at-risk alert for 8pm local *tomorrow*. The intent is to
 * catch the user before midnight when their streak would otherwise break — a
 * Duolingo-style loss-aversion push that measurably rescues streaks.
 *
 * Call this after every successful scan; it cancels any prior at-risk alert
 * first so we don't fire stale copy with the wrong streak count.
 */
export async function scheduleStreakAtRiskAlert(streakCount: number): Promise<void> {
  await cancelNotificationsByType('streakAtRisk')

  // Only bother once there's something to lose. A 0- or 1-day streak isn't
  // emotionally loaded enough for loss aversion to work.
  if (streakCount < 2) return

  const tomorrow8pm = new Date()
  tomorrow8pm.setDate(tomorrow8pm.getDate() + 1)
  tomorrow8pm.setHours(20, 0, 0, 0)

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Your ${streakCount}-day streak is about to end`,
      body: 'Scan now to keep it alive. Takes 10 seconds.',
      data: { type: 'streakAtRisk', screen: 'scan', streak: streakCount },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow8pm,
    },
  })
}

/**
 * Earliest hour we'll fire a risk-window nudge. Even if the user picks the
 * Morning bucket (which starts at 5am, so the natural -30min nudge would be
 * 4:30am), floor to 6am — earlier than that is hostile, not helpful.
 */
const RISK_WINDOW_NUDGE_FLOOR_HOUR = 6

/**
 * Schedule a daily nudge ~30 minutes before the user's stated high-risk
 * window. Cancels any prior risk-window nudge first. Pass `null` to remove
 * the nudge without scheduling a new one.
 *
 * Notification copy intentionally avoids language like "you're about to
 * fail" — frames the window as something to walk into prepared, not afraid.
 */
export async function scheduleRiskWindowNudge(window: RiskWindow | null): Promise<void> {
  await cancelNotificationsByType('riskWindow')
  if (!window) return

  // 30 minutes before the window opens, floored at the early-morning cutoff.
  const targetTotalMin = window.start * 60 - 30
  const flooredTotalMin = Math.max(targetTotalMin, RISK_WINDOW_NUDGE_FLOOR_HOUR * 60)
  const hour = Math.floor(flooredTotalMin / 60)
  const minute = flooredTotalMin % 60

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Your ${window.label.toLowerCase()} window is coming up`,
      body: 'Open the app first. Two minutes of breathing beats one slip.',
      data: {
        type: 'riskWindow',
        screen: 'sos',
        windowLabel: window.label,
        windowStart: window.start,
        windowEnd: window.end,
      },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  })
}

/**
 * Schedule anniversary notifications at 30, 90, and 365 days. These are
 * high-emotion conversion moments — the milestone push lands, then the
 * dashboard can gate a celebratory paywall placement.
 */
export async function scheduleAnniversaryAlerts(quitDate: Date): Promise<void> {
  await cancelNotificationsByType('anniversary')

  const anniversaries = [
    {
      days: 30,
      title: '30 days clean',
      body: 'One month. Your body and brain are visibly different.',
    },
    {
      days: 90,
      title: '90 days clean',
      body: 'Three months. Most people never make it here. You did.',
    },
    { days: 365, title: 'One year clean', body: 'A full year. This is who you are now.' },
  ]

  for (const a of anniversaries) {
    const fireAt = new Date(quitDate.getTime() + a.days * 24 * 3600 * 1000)
    if (fireAt.getTime() <= Date.now()) continue

    await Notifications.scheduleNotificationAsync({
      content: {
        title: a.title,
        body: a.body,
        data: { type: 'anniversary', days: a.days, screen: 'index' },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
      },
    })
  }
}

/**
 * Schedule a reactivation push for users who stop opening the app. Fires 7
 * days after the last app session with an empathetic nudge. Cancel + reschedule
 * on every app open so it only ever fires during a real absence.
 */
export async function scheduleReactivationPush(): Promise<void> {
  await cancelNotificationsByType('reactivation')

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Still here with you',
      body: 'Whatever the last week looked like, today can be day 1. One tap to check in.',
      data: { type: 'reactivation', screen: 'index' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 7 * 24 * 3600,
    },
  })
}

/**
 * Re-arm the TIME_INTERVAL "we miss you" pushes (48 h inactivity, 7 d
 * reactivation). These only do their job if reset every time the user actually
 * uses the app — they're cancelled + rescheduled on each open. Cold-start
 * bootstrap covers a killed→launch open, but a user who only *backgrounds* the
 * app (never kills it) and foregrounds daily would otherwise never reset these,
 * so the pushes fire at an active user. Call this on AppState→active too.
 */
export async function rescheduleInactivityTimers(): Promise<void> {
  try {
    await scheduleInactivityWarning()
    await scheduleReactivationPush()
  } catch (error) {
    if (__DEV__) console.error('[notifications] inactivity reschedule failed:', error)
  }
}

// De-dupe key for cold-start notification routing. We store the delivery
// timestamp of the last response we acted on (not the identifier, which repeats
// across daily/weekly fires) so we route each real tap exactly once.
const LAST_HANDLED_NOTIFICATION_KEY = 'lastHandledNotificationDate'

/**
 * Record that a notification response has been handled, so the same response
 * isn't re-routed on the next cold start. `getLastNotificationResponseAsync`
 * keeps returning the last response even on a normal manual launch, so every
 * response handled by the live listener must also be marked here.
 */
export async function markNotificationHandled(
  response: Notifications.NotificationResponse,
): Promise<void> {
  const deliveredAt = response.notification.date
  if (typeof deliveredAt === 'number') {
    await AsyncStorage.setItem(LAST_HANDLED_NOTIFICATION_KEY, String(deliveredAt))
  }
}

/**
 * Returns the notification response that cold-launched the app, but only once.
 * `addNotificationResponseReceivedListener` is not guaranteed to fire for the
 * tap that launches the app from a killed state, so we read the launch response
 * here. Because `getLastNotificationResponseAsync` also returns *stale*
 * responses on an ordinary manual launch, we de-dupe on the notification's
 * delivery timestamp (persisted across launches) — which also handles repeating
 * notifications correctly, since each fire gets a fresh delivery date.
 */
export async function consumeColdStartNotificationResponse(): Promise<Notifications.NotificationResponse | null> {
  const response = await Notifications.getLastNotificationResponseAsync()
  if (!response) return null

  const deliveredAt = response.notification.date
  if (typeof deliveredAt !== 'number') return null

  const storedRaw = await AsyncStorage.getItem(LAST_HANDLED_NOTIFICATION_KEY)
  const lastHandled = storedRaw ? Number(storedRaw) : 0
  if (deliveredAt <= lastHandled) return null

  await AsyncStorage.setItem(LAST_HANDLED_NOTIFICATION_KEY, String(deliveredAt))
  return response
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync()
}

/**
 * Cancel notifications matching a specific type
 */
async function cancelNotificationsByType(type: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  for (const notification of scheduled) {
    if (notification.content.data?.type === type) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier)
    }
  }
}

/**
 * Reschedule all notifications after a relapse.
 *
 * `opts.reminderTime` keeps the user's chosen reminder time; without it the
 * daily reminder would silently reset to the 09:00 default on every relapse.
 * `opts.riskWindow` mirrors bootstrap's contract: `undefined` leaves the
 * risk-window schedule untouched, `null` clears it, anything else
 * (re)schedules it so the nudge doesn't vanish until the next cold start.
 */
export async function rescheduleAfterRelapse(
  newStartDate: Date,
  opts?: { reminderTime?: string; riskWindow?: RiskWindow | null },
): Promise<void> {
  await cancelAllNotifications()
  await scheduleAllUpcomingMilestones(newStartDate)
  await scheduleAnniversaryAlerts(newStartDate)
  const { hour, minute } = parseTimeString(opts?.reminderTime ?? '09:00')
  await scheduleDailyReminder(hour, minute)
  await scheduleInactivityWarning()
  if (opts && opts.riskWindow !== undefined) {
    await scheduleRiskWindowNudge(opts.riskWindow)
  }
  // Don't re-arm streak-at-risk: the streak is 0 after relapse, so there's
  // nothing at risk yet. It'll be rescheduled naturally on the next scan.
}

/**
 * Parse a time string (HH:MM) into hour and minute.
 * Falls back to 09:00 for malformed input — "00:00" correctly yields 0, not 9.
 */
export function parseTimeString(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(':').map(Number)
  const hour = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 9
  const minute = Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0
  return { hour, minute }
}
