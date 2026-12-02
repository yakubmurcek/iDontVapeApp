/**
 * Local notifications: scheduling, cold-start routing, and the one-time
 * cleanup of the original app's pushes.
 *
 * Every notification carries `data.type` (what it is) and `data.screen` (where
 * a tap goes, resolved by `utils/notificationRoutes.ts`).
 */

import { type PlanInput, planNotifications } from '@/utils/notificationPlan'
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

export type { NotificationType } from '@/utils/notificationPlan'
export { parseTimeString } from '@/utils/notificationPlan'

/** Bump when the set or meaning of scheduled notifications changes. */
const SCHEDULE_VERSION = '3'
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

export type ScheduleInput = Omit<PlanInput, 'now' | 'sentAt'>

// Fire times (ms) of everything planned lately, so a re-plan knows what has
// already gone out today and keeps the daily cap (notificationPlan `sentAt`).
const PLANNED_TIMES_KEY = 'notificationPlannedTimes'
const SENT_MEMORY_MS = 2 * 24 * 60 * 60 * 1000

async function readPlannedTimes(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(PLANNED_TIMES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((t): t is number => Number.isFinite(t)) : []
  } catch {
    return []
  }
}

/**
 * Write the whole schedule from the plan (utils/notificationPlan.ts). Safe to
 * call repeatedly: it replaces everything this app scheduled. Called on every
 * open, so the rolling week of daily pushes moves with the user.
 */
export async function scheduleAll(input: ScheduleInput): Promise<void> {
  const now = new Date()
  const nowMs = now.getTime()
  // Planned earlier and due by now: assume delivered (over-counting only
  // ever means fewer pushes, never more).
  const sent = (await readPlannedTimes()).filter((t) => t <= nowMs && t > nowMs - SENT_MEMORY_MS)
  const plan = planNotifications({ ...input, now, sentAt: sent.map((t) => new Date(t)) })
  await cancelAllNotifications()
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: n.data, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.fireAt },
    })
  }
  await AsyncStorage.setItem(
    PLANNED_TIMES_KEY,
    JSON.stringify([...sent, ...plan.map((n) => n.fireAt.getTime())]),
  )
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
