/**
 * The notification plan: which local pushes fire when, as plain data. Pure
 * (no expo-notifications) so the rules below are unit-tested; the scheduler
 * in `utils/notifications.ts` only writes this plan out as dated triggers.
 *
 * Rules (docs/PLAYBOOK_APPLIED.md §2, "Notifications"):
 * - Everything is a one-shot dated push. Daily pushes (close the day, the
 *   risk-window heads-up) are written for the next `HORIZON_DAYS` days only,
 *   and the plan is rebuilt on every app open. Someone who stops opening the
 *   app stops getting daily reminders after a week, the way Duolingo stops
 *   practice reminders (F13); the 7-day "Still here" push is the last word.
 * - At most `DAILY_CAP` pushes per local day. When more compete, the higher
 *   priority wins (see `PRIORITY`).
 * - `until`: nothing fires at or after it. Set to the end of the 72 hour free
 *   window for anyone without an active subscription, so no reminder ever
 *   lands on the paywall (REMAKE_PLAN §2 item 8). null = no end (subscriber).
 * - No new health or withdrawal-timing claims in copy. Stage pushes reuse the
 *   sourced timeline text.
 */
import { shortTipForDay } from '@/constants/steps'
import { TIMELINE } from '@/constants/timeline'
import type { RiskWindow } from '@/store/onboardingStore'
import { MS_PER_DAY, MS_PER_HOUR, freeWindowEndsAt, localDateKey } from '@/utils/quit'

export type NotificationType =
  | 'stage'
  | 'checkInReminder'
  | 'riskWindow'
  | 'inactivity'
  | 'reactivation'
  | 'anniversary'
  | 'dayTwo'
  | 'freeWindowEnding'

/** Days ahead (today included) that daily pushes are written for. */
export const HORIZON_DAYS = 7
/** Most pushes on one local day. */
export const DAILY_CAP = 2
/** Stages earlier than this fire while the user is still in onboarding mood; no push for them. */
export const STAGE_ALERT_MIN_HOURS = 24
/** Earliest hour for a risk-window nudge; before 6am a push is hostile, not helpful. */
const RISK_WINDOW_NUDGE_FLOOR_HOUR = 6
/** Most words in a risk-window body (playbook: their reason plus one step, at most 20). */
export const RISK_BODY_MAX_WORDS = 20
/** Day 2 morning push time. */
const DAY_TWO_HOUR = 8
const DAY_TWO_MINUTE = 30
/** The "one free day left" push is kept inside waking hours. */
const QUIET_BEFORE_HOUR = 9
const QUIET_AFTER_HOUR = 21

/**
 * Lower number wins a day's slot. The free-window notice and the evening
 * close are the loop; the day-2 morning push is the first-week hook (F07);
 * milestones come before the daily risk-window heads-up because they are
 * rare (a few days in the first week); the 48 h inactivity push is the most
 * redundant with the daily close, so it yields to everything.
 */
export const PRIORITY: Record<NotificationType, number> = {
  freeWindowEnding: 0,
  checkInReminder: 1,
  dayTwo: 2,
  reactivation: 3,
  anniversary: 4,
  stage: 5,
  riskWindow: 6,
  inactivity: 7,
}

export interface PlannedNotification {
  type: NotificationType
  fireAt: Date
  title: string
  body: string
  /** `type` and `screen` (utils/notificationRoutes.ts) plus extras. */
  data: Record<string, string | number>
}

export interface PlanInput {
  now: Date
  /** Start of the current run (last slip, else the quit date). null = not onboarded. */
  runStart: Date | null
  /** When the user finished onboarding (starts the free window and the day count). */
  onboardedAt: string | null
  /** "HH:MM", local, for the evening close. */
  reminderTime: string
  riskWindow: RiskWindow | null
  /** The user's own reason, as typed in onboarding. */
  motivation: string
  /** Nothing fires at or after this. null = no end. */
  until: Date | null
  /** True when today's check-in is already in: no "close the day" tonight. */
  closedToday: boolean
  /**
   * Pushes from earlier plans that were due at or before `now`. Each one has
   * used up a slot on its local day, so a re-plan later that day (the app is
   * opened on every tap of a push) cannot add a third.
   */
  sentAt?: readonly Date[]
}

/** "HH:MM" to hour and minute; malformed input falls back to 20:00. */
export function parseTimeString(time: string): { hour: number; minute: number } {
  const [h, m] = time.split(':').map(Number)
  const hour = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 20
  const minute = Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0
  return { hour, minute }
}

/** Local time `hour:minute` on the day `offset` days after `base`'s day. */
function atLocal(base: Date, offset: number, hour: number, minute: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset, hour, minute)
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean)
}

/**
 * Their own reason, then one coping step, in at most RISK_BODY_MAX_WORDS
 * words. A long reason is cut with an ellipsis; an empty one (or one with no
 * room left) falls back to the step alone. Never moralising: no "remember
 * why", no "don't".
 */
export function riskWindowBody(motivation: string, tip: string): string {
  const step = `Try this: ${tip}`
  const room = RISK_BODY_MAX_WORDS - words(step).length
  const reason = words(motivation.replace(/["“”]/g, ''))
  if (reason.length === 0 || room < 3) return step
  const cut = reason.length > room
  const shown = reason
    .slice(0, room)
    .join(' ')
    .replace(/[.,;:!?]+$/, '')
  return `“${shown}${cut ? '…' : ''}” ${step}`
}

function dayNumber(onboardedAt: string | null, at: Date): number {
  if (!onboardedAt) return 1
  const start = new Date(onboardedAt)
  if (!Number.isFinite(start.getTime())) return 1
  const a = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12).getTime()
  const b = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 12).getTime()
  return Math.max(1, Math.round((b - a) / MS_PER_DAY) + 1)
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

/** Every candidate push before the cap and the `until` cut. */
function candidates(input: PlanInput): PlannedNotification[] {
  const { now, runStart, riskWindow } = input
  const out: PlannedNotification[] = []

  // Daily: close the day, and the risk-window heads-up, for the horizon.
  const { hour, minute } = parseTimeString(input.reminderTime)
  for (let offset = 0; offset < HORIZON_DAYS; offset++) {
    if (!(offset === 0 && input.closedToday)) {
      out.push({
        type: 'checkInReminder',
        fireAt: atLocal(now, offset, hour, minute),
        title: 'Close the day',
        body: 'Vape-free today? Close the day and add your star.',
        data: { type: 'checkInReminder', screen: 'checkin' },
      })
    }
    if (riskWindow) {
      const total = Math.max(riskWindow.start * 60 - 30, RISK_WINDOW_NUDGE_FLOOR_HOUR * 60)
      const fireAt = atLocal(now, offset, Math.floor(total / 60), total % 60)
      out.push({
        type: 'riskWindow',
        fireAt,
        title: `Your ${riskWindow.label.toLowerCase()} is coming up`,
        body: riskWindowBody(
          input.motivation,
          shortTipForDay(dayNumber(input.onboardedAt, fireAt)),
        ),
        data: { type: 'riskWindow', screen: 'sos', windowLabel: riskWindow.label },
      })
    }
  }

  // Away from the app: 48 hours and 7 days after this open.
  out.push({
    type: 'inactivity',
    fireAt: new Date(now.getTime() + 48 * MS_PER_HOUR),
    title: 'Quick check-in?',
    body: 'Two days since you opened the app. How are the cravings?',
    data: { type: 'inactivity', screen: 'checkin' },
  })
  out.push({
    type: 'reactivation',
    fireAt: new Date(now.getTime() + 7 * MS_PER_DAY),
    title: 'Still here',
    body: 'Whatever last week looked like, your total vape-free days are still counted.',
    data: { type: 'reactivation', screen: 'index' },
  })

  if (input.onboardedAt) {
    const start = new Date(input.onboardedAt)
    if (Number.isFinite(start.getTime())) {
      // The morning after onboarding: a new step is waiting (F07, F12).
      out.push({
        type: 'dayTwo',
        fireAt: atLocal(start, 1, DAY_TWO_HOUR, DAY_TWO_MINUTE),
        title: 'Day 2',
        body: "A new step is waiting. Commit to today, and tap I'm craving if one hits.",
        data: { type: 'dayTwo', screen: 'index' },
      })
      // Hour 48 of the free window, moved into waking hours (F25: no surprise).
      if (input.until) {
        let at = new Date(start.getTime() + 48 * MS_PER_HOUR)
        if (at.getHours() < QUIET_BEFORE_HOUR) at = atLocal(at, 0, QUIET_BEFORE_HOUR, 0)
        else if (at.getHours() >= QUIET_AFTER_HOUR) at = atLocal(at, 0, QUIET_AFTER_HOUR, 0)
        out.push({
          type: 'freeWindowEnding',
          fireAt: at,
          title: 'About one free day left',
          body: 'Your days, stars and log stay either way.',
          data: { type: 'freeWindowEnding', screen: 'index' },
        })
      }
    }
  }

  if (runStart) {
    for (const stage of TIMELINE) {
      if (stage.hours < STAGE_ALERT_MIN_HOURS) continue
      out.push({
        type: 'stage',
        fireAt: new Date(runStart.getTime() + stage.hours * MS_PER_HOUR),
        title: stage.title,
        body: stage.body,
        data: { type: 'stage', stageId: stage.id, screen: 'progress' },
      })
    }
    for (const a of ANNIVERSARIES) {
      out.push({
        type: 'anniversary',
        fireAt: new Date(runStart.getTime() + a.days * MS_PER_DAY),
        title: a.title,
        body: a.body,
        data: { type: 'anniversary', days: a.days, screen: 'index' },
      })
    }
  }

  return out
}

/**
 * The plan: future pushes before `until`, at most DAILY_CAP per local day by
 * priority, in time order. Pushes already sent that day (`sentAt`) count
 * toward the cap. Without a run (not onboarded) there is nothing to remind
 * anyone of, so the plan is empty.
 */
export function planNotifications(input: PlanInput): PlannedNotification[] {
  if (!input.runStart) return []
  const nowMs = input.now.getTime()
  const untilMs = input.until ? input.until.getTime() : Infinity
  const live = candidates(input).filter((n) => {
    const t = n.fireAt.getTime()
    return Number.isFinite(t) && t > nowMs && t < untilMs
  })

  const byDay = new Map<string, PlannedNotification[]>()
  for (const n of live) {
    const key = localDateKey(n.fireAt)
    byDay.set(key, [...(byDay.get(key) ?? []), n])
  }
  const sentPerDay = new Map<string, number>()
  for (const at of input.sentAt ?? []) {
    if (!(at.getTime() <= nowMs)) continue
    const key = localDateKey(at)
    sentPerDay.set(key, (sentPerDay.get(key) ?? 0) + 1)
  }
  const kept: PlannedNotification[] = []
  for (const [key, day] of byDay) {
    day.sort(
      (a, b) => PRIORITY[a.type] - PRIORITY[b.type] || a.fireAt.getTime() - b.fireAt.getTime(),
    )
    kept.push(...day.slice(0, Math.max(0, DAILY_CAP - (sentPerDay.get(key) ?? 0))))
  }
  return kept.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
}

/**
 * Nothing may fire at or after this. A subscriber has no deadline; anyone
 * else gets the end of the free window, or "now" (nothing at all) when the
 * window start is unknown. Before Superwall has reported a status the user is
 * treated as not subscribed, and the status-change re-sync restores the rest.
 */
export function pushDeadline(
  entitled: boolean,
  onboardedAt: string | null,
  now: Date,
): Date | null {
  if (entitled) return null
  const end = freeWindowEndsAt(onboardedAt)
  return new Date(end ?? now.getTime())
}
