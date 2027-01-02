/**
 * Local notifications: scheduling, cold-start routing, and the one-time
 * cleanup of the original app's pushes.
 *
 * Every notification carries `data.type` (what it is) and `data.screen` (where
 * a tap goes, resolved by `utils/notificationRoutes.ts`).
 */

import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import {
  type PlanInput,
  type PlannedNotification,
  planNotifications,
} from '@/utils/notificationPlan'
import { NOTIFICATION_KEYS } from '@/utils/notificationKeys'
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

/**
 * Drop planned records that have not fired yet, without touching the OS
 * schedule. Called on cancel, and when iOS permission is off.
 * `silentlyDue`: also mark already-due unreported records as reported
 * without sending them, because with permission off we cannot tell whether
 * they were ever shown.
 */
export async function forgetPendingPlan(silentlyDue = false): Promise<void> {
  const nowMs = Date.now()
  const records = await readPlanned()
  const kept = records
    .filter((r) => r.t <= nowMs)
    .map((r) => (silentlyDue ? { ...r, reported: true } : r))
  const changed =
    kept.length !== records.length || (silentlyDue && records.some((r) => !r.reported))
  if (changed) await writePlanned(kept)
}

/**
 * Cancel everything scheduled. Also forgets the cancelled pushes in the
 * planned log, so they are never later reported as sent.
 */
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync()
  await forgetPendingPlan()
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

// Everything planned lately, so a re-plan knows what has already gone out
// today and keeps the daily cap (notificationPlan `sentAt`), and so each push
// is reported once as sent after its time passes (`notification_sent`). With
// `notification_opened` that gives an open rate per type, template and hour.
// Known bias: a push is reported on the next app open, so pushes to people
// who never open the app again are never counted (open rate reads high for
// the users who drift away). Compare templates within the same cohort.
// Older builds stored bare fire times (numbers); those read as already
// reported, so they still count toward the cap but are never reported.
const PLANNED_TIMES_KEY = NOTIFICATION_KEYS.planned
const SENT_MEMORY_MS = 2 * 24 * 60 * 60 * 1000

interface PlannedRecord {
  /** Fire time, ms. */
  t: number
  type: string
  template?: string
  reported: boolean
}

async function readPlanned(): Promise<PlannedRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(PLANNED_TIMES_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    const out: PlannedRecord[] = []
    for (const item of parsed) {
      if (typeof item === 'number' && Number.isFinite(item)) {
        out.push({ t: item, type: 'unknown', reported: true })
      } else if (
        item &&
        typeof item === 'object' &&
        Number.isFinite((item as PlannedRecord).t) &&
        typeof (item as PlannedRecord).type === 'string'
      ) {
        const r = item as PlannedRecord
        out.push({
          t: r.t,
          type: r.type,
          template: typeof r.template === 'string' ? r.template : undefined,
          reported: r.reported === true,
        })
      }
    }
    return out
  } catch {
    return []
  }
}

async function writePlanned(records: PlannedRecord[]): Promise<void> {
  await AsyncStorage.setItem(PLANNED_TIMES_KEY, JSON.stringify(records))
}

function recordOf(n: PlannedNotification): PlannedRecord {
  const template = n.data.template
  return {
    t: n.fireAt.getTime(),
    type: n.type,
    template: typeof template === 'string' ? template : undefined,
    reported: false,
  }
}

/** One `notification_sent` per push whose time has passed; fire time as local parts. */
function reportSent(r: PlannedRecord): void {
  const at = new Date(r.t)
  track(ANALYTICS_EVENTS.notificationSent, {
    type: r.type,
    template: r.template ?? null,
    fire_hour: at.getHours(),
    fire_minute: at.getMinutes(),
    fire_weekday: at.getDay(),
    fired_at: at.toISOString(),
  })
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
  // ever means fewer pushes, never more). Report each once, however old.
  const due = (await readPlanned()).filter((r) => r.t <= nowMs)
  for (const r of due) {
    if (!r.reported) {
      reportSent(r)
      r.reported = true
    }
  }
  const sent = due.filter((r) => r.t > nowMs - SENT_MEMORY_MS)
  // Save the reported flags and drop the old plan's future records before
  // touching the schedule: a failure below can then neither report a push
  // twice nor later report one this run cancelled.
  await writePlanned(sent)
  const plan = planNotifications({
    ...input,
    now,
    sentAt: sent.map((r) => ({
      at: new Date(r.t),
      type: r.type && r.type !== 'unknown' ? r.type : undefined,
    })),
  })
  await Notifications.cancelAllScheduledNotificationsAsync()
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, data: n.data, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.fireAt },
    })
  }
  await writePlanned([...sent, ...plan.map(recordOf)])
}

// De-dupe key for cold-start routing: the delivery time of the last response
// acted on (identifiers repeat across daily fires, delivery times don't).
const LAST_HANDLED_NOTIFICATION_KEY = NOTIFICATION_KEYS.lastHandled

export async function markNotificationHandled(
  response: Notifications.NotificationResponse,
): Promise<void> {
  const deliveredAt = response.notification.date
  if (typeof deliveredAt === 'number') {
    await AsyncStorage.setItem(LAST_HANDLED_NOTIFICATION_KEY, String(deliveredAt))
  }
}

/** When a push was delivered. iOS gives seconds, Android milliseconds. */
export function notificationDate(raw: number): Date | null {
  const date = new Date(raw < 1e11 ? raw * 1000 : raw)
  return Number.isFinite(date.getTime()) ? date : null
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
  // The same one, not an older one: pushes can be tapped in any order.
  if (deliveredAt === lastHandled) return null

  await AsyncStorage.setItem(LAST_HANDLED_NOTIFICATION_KEY, String(deliveredAt))
  return response
}
