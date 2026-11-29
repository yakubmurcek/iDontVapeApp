/**
 * Local notifications: scheduling, cold-start routing, and the one-time
 * cleanup of the original app's pushes.
 *
 * Every notification carries `data.type` (what it is) and `data.screen` (where
 * a tap goes, resolved by `utils/notificationRoutes.ts`).
 */

import { TIMELINE, type TimelineStage } from '@/constants/timeline'
import type { RiskWindow } from '@/store/onboardingStore'
import { MS_PER_DAY, MS_PER_HOUR } from '@/utils/quit'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export type NotificationType =
  | 'stage'
  | 'checkInReminder'
  | 'riskWindow'
  | 'inactivity'
  | 'reactivation'
  | 'anniversary'

/** Stages earlier than this fire while the user is still in onboarding mood; no push for them. */
const STAGE_ALERT_MIN_HOURS = 24

/** Bump when the set or meaning of scheduled notifications changes. */
const SCHEDULE_VERSION = '2'
const SCHEDULE_VERSION_KEY = 'notificationScheduleVersion'

export async function getPermissionGranted(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync()
    return status === 'granted'
  } catch {
    return false
  }
}

/** Ask for permission (shows the iOS prompt once). True when granted. */
export async function requestPermissions(): Promise<boolean> {
  const { status: existingStatus } = await Notifications.getPermissionsAsync()
  let finalStatus = existingStatus
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }
  if (finalStatus !== 'granted') return false

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    })
  }
  return true
}

async function cancelNotificationsByType(type: NotificationType): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync()
  for (const notification of scheduled) {
    if (notification.content.data?.type === type) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier)
    }
  }
}

export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync()
}

/**
 * The original app scheduled "run your scan" and organ-milestone pushes. On
 * the first launch of the remake they are all cancelled once, before the new
 * schedule is written.
 */
export async function clearLegacyScheduleOnce(): Promise<void> {
  const stored = await AsyncStorage.getItem(SCHEDULE_VERSION_KEY)
  if (stored === SCHEDULE_VERSION) return
  await cancelAllNotifications()
  await AsyncStorage.setItem(SCHEDULE_VERSION_KEY, SCHEDULE_VERSION)
}

function stageAlertContent(stage: TimelineStage) {
  return {
    title: stage.title,
    body: stage.body,
    data: { type: 'stage', stageId: stage.id, screen: 'progress' },
    sound: 'default' as const,
  }
}

/** One push per upcoming timeline stage (24 h and later) of the current run. */
export async function scheduleStageAlerts(runStart: Date): Promise<void> {
  await cancelNotificationsByType('stage')
  for (const stage of TIMELINE) {
    if (stage.hours < STAGE_ALERT_MIN_HOURS) continue
    const fireAt = new Date(runStart.getTime() + stage.hours * MS_PER_HOUR)
    if (fireAt.getTime() <= Date.now()) continue
    await Notifications.scheduleNotificationAsync({
      content: stageAlertContent(stage),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    })
  }
}

/** The daily "how was today?" nudge. */
export async function scheduleCheckInReminder(hour: number, minute: number): Promise<void> {
  await cancelNotificationsByType('checkInReminder')
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'How was today?',
      body: 'Ten seconds: cravings, mood, done.',
      data: { type: 'checkInReminder', screen: 'checkin' },
      sound: 'default',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  })
}

/** Earliest hour for a risk-window nudge; before 6am a push is hostile, not helpful. */
const RISK_WINDOW_NUDGE_FLOOR_HOUR = 6

/** Daily nudge ~30 minutes before the user's craving window. `null` removes it. */
export async function scheduleRiskWindowNudge(window: RiskWindow | null): Promise<void> {
  await cancelNotificationsByType('riskWindow')
  if (!window) return

  const targetTotalMin = window.start * 60 - 30
  const flooredTotalMin = Math.max(targetTotalMin, RISK_WINDOW_NUDGE_FLOOR_HOUR * 60)
  const hour = Math.floor(flooredTotalMin / 60)
  const minute = flooredTotalMin % 60

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Your ${window.label.toLowerCase()} is coming up`,
      body: 'That is usually when cravings hit. Tap if one does, there is a 15 minute plan.',
      data: { type: 'riskWindow', screen: 'sos', windowLabel: window.label },
      sound: 'default',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  })
}

const ANNIVERSARIES = [
  {
    days: 7,
    title: 'One week',
    body: 'Seven days without a vape. The first week is the hardest one.',
  },
  {
    days: 30,
    title: 'One month',
    body: 'A month vape-free. Look at how far the cravings have come.',
  },
  { days: 90, title: 'Three months', body: 'Ninety days. This is a habit now, not an effort.' },
  { days: 365, title: 'One year', body: 'A full year without vaping.' },
] as const

export async function scheduleAnniversaryAlerts(runStart: Date): Promise<void> {
  await cancelNotificationsByType('anniversary')
  for (const a of ANNIVERSARIES) {
    const fireAt = new Date(runStart.getTime() + a.days * MS_PER_DAY)
    if (fireAt.getTime() <= Date.now()) continue
    await Notifications.scheduleNotificationAsync({
      content: {
        title: a.title,
        body: a.body,
        data: { type: 'anniversary', days: a.days, screen: 'index' },
        sound: 'default',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    })
  }
}

/** 48 h without opening the app. Re-armed on every open. */
export async function scheduleInactivityWarning(): Promise<void> {
  await cancelNotificationsByType('inactivity')
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Quick check-in?',
      body: 'Two days since you opened the app. How are the cravings?',
      data: { type: 'inactivity', screen: 'checkin' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 48 * 3600,
    },
  })
}

/** 7 days without opening the app. Re-armed on every open. */
export async function scheduleReactivationPush(): Promise<void> {
  await cancelNotificationsByType('reactivation')
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Still here',
      body: 'Whatever last week looked like, your total vape-free days are still counted.',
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
 * Re-arm the "we miss you" timers. Called on cold start and on every
 * foreground, so they only ever fire during a real absence.
 */
export async function rescheduleInactivityTimers(): Promise<void> {
  try {
    await scheduleInactivityWarning()
    await scheduleReactivationPush()
  } catch (error) {
    if (__DEV__) console.error('[notifications] inactivity reschedule failed:', error)
  }
}

export interface ScheduleInput {
  /** Start of the current run (last slip, else the quit date). */
  runStart: Date | null
  reminderTime: string
  riskWindow: RiskWindow | null
}

/** Write the whole schedule. Safe to call repeatedly; every type replaces itself. */
export async function scheduleAll(input: ScheduleInput): Promise<void> {
  const { hour, minute } = parseTimeString(input.reminderTime)
  await scheduleCheckInReminder(hour, minute)
  await scheduleRiskWindowNudge(input.riskWindow)
  await scheduleInactivityWarning()
  await scheduleReactivationPush()
  if (input.runStart) {
    await scheduleStageAlerts(input.runStart)
    await scheduleAnniversaryAlerts(input.runStart)
  } else {
    await cancelNotificationsByType('stage')
    await cancelNotificationsByType('anniversary')
  }
}

// De-dupe key for cold-start routing: the delivery time of the last response
// acted on (identifiers repeat across daily fires, delivery times don't).
const LAST_HANDLED_NOTIFICATION_KEY = 'lastHandledNotificationDate'

export async function markNotificationHandled(
  response: Notifications.NotificationResponse,
): Promise<void> {
  const deliveredAt = response.notification.date
  if (typeof deliveredAt === 'number') {
    await AsyncStorage.setItem(LAST_HANDLED_NOTIFICATION_KEY, String(deliveredAt))
  }
}

/**
 * The response that cold-launched the app, once. `getLastNotificationResponseAsync`
 * also returns stale responses on a normal launch, hence the de-dupe.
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

/** "HH:MM" to hour and minute; malformed input falls back to 20:00. */
export function parseTimeString(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(':').map(Number)
  const hour = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 20
  const minute = Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0
  return { hour, minute }
}
