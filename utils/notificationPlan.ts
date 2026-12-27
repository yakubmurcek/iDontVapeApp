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
 *   practice reminders (F13). The 48 h "quick check-in" takes the place of
 *   the evening close on the first evening 48 h after the last open. Later
 *   milestones (stages, anniversaries) still fire; they are not daily.
 * - At most `DAILY_CAP` pushes per local day, as two slots: an evening slot
 *   (free-days notice, else the 48 h "quick check-in", else the evening
 *   close) and a moment slot (everything else). Each slot keeps its highest
 *   priority push (see `PRIORITY`); in the first `ALWAYS_RISK_FIRST_DAYS`
 *   programme days the craving heads-up leads the moment slot, because those
 *   are the days most people relapse (Garvey 1992: 62% by day 14). With the
 *   heads-up there, "One week" takes that day's evening slot from the close,
 *   or nobody with a craving time would ever get it. A slot
 *   left empty can go to the other slot's runner-up.
 * - `until`: nothing fires at or after it. Set to the end of the 72 hour free
 *   window for anyone without an active subscription, so no reminder ever
 *   lands on the paywall (REMAKE_PLAN §2 item 8). null = no end (subscriber).
 * - No new health or withdrawal-timing claims in copy. Stage pushes reuse the
 *   sourced timeline text.
 * - Daily pushes never repeat word for word on back-to-back days and never
 *   land on the hour or half hour (docs/research: Duolingo found unseen
 *   templates convert best; HeartSteps saw a repeated prompt's effect fade).
 *   The wording rotates by local day and the minute shifts by a per-day
 *   offset. Both are derived from the date, not random, so a re-plan on the
 *   next app open lands on the same choice.
 * - The craving heads-up thins out once the user is calm: after the first
 *   two weeks, three calm check-ins in a row (no cravings, no SOS) drop it to
 *   every third day. Quit-app reviewers named a daily reminder on non-craving
 *   days as a trigger in itself.
 * - Nothing personal on the lock screen: the user's reason (which can be
 *   private, like a pregnancy) is never in a push. It is not even an input
 *   here; the SOS screen the risk-window push opens shows it in the app.
 */
import { shortTipForDay } from '@/constants/steps'
import { TIMELINE } from '@/constants/timeline'
import type { VapingLog } from '@/store/logsStore'
import type { RiskWindow } from '@/store/onboardingStore'
import { logDayKey } from '@/utils/checkins'
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  freeWindowEndsAt,
  programDayMisleads,
  localDateKey,
} from '@/utils/quit'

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
/**
 * No push for earlier stages. Their text is withdrawal timing ("usually
 * peaks", "clearing") on days 2-3, when a push should help with the craving
 * itself, not predict one. They still show on the Progress screen.
 */
export const STAGE_ALERT_MIN_HOURS = 96
/** Earliest hour for a risk-window nudge; before 6am a push is hostile, not helpful. */
const RISK_WINDOW_NUDGE_FLOOR_HOUR = 6
/** Most words in a risk-window body (playbook: their reason plus one step, at most 20). */
export const RISK_BODY_MAX_WORDS = 20
/** Day 2 morning push time. */
const DAY_TWO_HOUR = 8
const DAY_TWO_MINUTE = 30
/** Minutes after the chosen time the evening close may fire; none lands on :00, :15, :30 or :45. */
export const CHECK_IN_OFFSETS_MIN = [4, 7, 11, 13, 17, 19, 23] as const
/** Minutes before the craving window the heads-up may fire. */
export const RISK_LEAD_MIN = [22, 26, 28, 34, 37, 41] as const
/** Calm check-ins in a row that thin the craving heads-up out. */
export const CALM_STREAK_DAYS = 3
/** In calm mode the heads-up fires on one day in this many. */
export const CALM_RISK_EVERY_DAYS = 3
/** The first days always get the heads-up, calm or not (highest relapse risk). */
export const ALWAYS_RISK_FIRST_DAYS = 14
/** Milestones, the free window's last day and "Your days still count" stay inside these hours. */
const QUIET_BEFORE_HOUR = 9
const QUIET_AFTER_HOUR = 21

/**
 * Lower number wins within a slot. Evening slot: the free-window notice (no
 * surprise paywall), then the 48 h quick check-in (it replaces that evening's
 * close), then the close. Moment slot after the first two weeks: milestones
 * before the daily heads-up because they are rare. In the first two weeks
 * the heads-up goes first instead (`EARLY_RISK_PRIORITY`).
 */
export const PRIORITY: Record<NotificationType, number> = {
  freeWindowEnding: 0,
  inactivity: 1,
  checkInReminder: 2,
  dayTwo: 3,
  reactivation: 4,
  anniversary: 5,
  stage: 6,
  riskWindow: 7,
}
/** The heads-up's priority on programme days 1 to ALWAYS_RISK_FIRST_DAYS: ahead of the whole moment slot. */
const EARLY_RISK_PRIORITY = -1
/** An anniversary in the evening slot (first days only): after the free-window notice, before the rest. */
const EARLY_ANNIVERSARY_PRIORITY = 0.5
const EVENING_SLOT: ReadonlySet<NotificationType> = new Set([
  'freeWindowEnding',
  'inactivity',
  'checkInReminder',
])

export interface PlannedNotification {
  type: NotificationType
  fireAt: Date
  title: string
  body: string
  /**
   * `type` and `screen` (utils/notificationRoutes.ts) plus extras. Rotating
   * pushes carry `template` (e.g. "checkIn.2") so opens can be compared.
   */
  data: Record<string, string | number>
}

/** A push from an earlier plan that is due. `type` tells which slot it used; unknown for old logs. */
export interface SentPush {
  at: Date
  type?: string
}

export interface PlanInput {
  now: Date
  /** Start of the current run (last slip, else the quit date). null = not onboarded. */
  runStart: Date | null
  /** Start of the free window: the first onboarding this phone ever saw. */
  onboardedAt: string | null
  /** Start of the day count and the daily themes: the latest onboarding. */
  programStartedAt: string | null
  /** When they stopped vaping, as they told the app; can be long before the setup. Unknown = the setup day. */
  quitDate?: string | null
  /** False when they gave no weekly spend: day 14 has no savings to show. Unknown = true. */
  hasSpend?: boolean
  /** "HH:MM", local, for the evening close. */
  reminderTime: string
  riskWindow: RiskWindow | null
  /** Nothing fires at or after this. null = no end. */
  until: Date | null
  /** True when today's check-in is already in: no "close the day" tonight. */
  closedToday: boolean
  /**
   * Pushes from earlier plans that were due at or before `now`. Each one has
   * used up a slot on its local day, so a re-plan later that day (the app is
   * opened on every tap of a push) cannot add a third.
   */
  sentAt?: readonly (Date | SentPush)[]
  /** Most recent calm check-in days in a row (see `calmStreak`). 0 when unknown. */
  calmStreak?: number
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

/** Days since the epoch for `d`'s local calendar day; the seed for daily choices. */
export function localDayIndex(d: Date): number {
  // Date.UTC on the local calendar date: no DST or zone offset can make two
  // local days share an index (Math.round of local noon did in UTC+0 zones).
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY)
}

/** Small integer hash, so per-day offsets look unordered but stay stable. */
function hash(n: number): number {
  let x = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return (x ^ (x >>> 16)) >>> 0
}

function pickForDay<T>(options: readonly T[], day: number, salt: number): T {
  return options[hash(day * 31 + salt) % options.length]
}

/**
 * Calm check-in days in a row, counting back from the latest check-in: a day
 * is calm when its check-in says no cravings and the user did not ride one
 * out in SOS that day. Stops at the first day that is not calm or has no
 * check-in.
 */
export function calmStreak(logs: readonly VapingLog[], now: Date): number {
  const resisted = new Set(
    logs
      .filter((l) => l.entryType === 'cravingResisted')
      .map((l) => localDateKey(new Date(l.timestamp))),
  )
  const checkIns = new Map<string, VapingLog>()
  for (const l of logs) {
    if (l.entryType !== 'checkIn') continue
    const key = logDayKey(l)
    const prev = checkIns.get(key)
    if (!prev || prev.timestamp < l.timestamp) checkIns.set(key, l)
  }
  let streak = 0
  // Today may not be closed yet: start from today if it is, else yesterday.
  // A craving ridden out today ends the streak at once, check-in or not.
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (resisted.has(localDateKey(cursor))) return 0
  if (!checkIns.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  for (;;) {
    const key = localDateKey(cursor)
    const c = checkIns.get(key)
    if (!c || c.cravings !== 0 || resisted.has(key)) return streak
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
}

/**
 * Minute of the evening close: the chosen time plus the day's offset, moved
 * before the chosen time instead when adding would cross midnight (so the
 * push stays on its own day and in that day's cap).
 */
function checkInMinute(hour: number, minute: number, day: number): number {
  const off = pickForDay(CHECK_IN_OFFSETS_MIN, day, 1)
  return hour * 60 + minute + off < 24 * 60 ? minute + off : minute - off
}

/**
 * Push copy limits (Jakub, 2026-12-13: nobody reads long notifications).
 * Every fixed title and body below stays inside them; tests check it.
 */
export const PUSH_TITLE_MAX = 26
export const PUSH_BODY_MAX = 43

/** `day` is the programme day; null when it would clash with their time without a vape. */
const CHECK_IN_TEMPLATES: readonly ((day: number | null) => {
  title: string
  body: string
})[] = [
  () => ({ title: 'Close the day', body: 'Vape-free today? Add your star.' }),
  (day) => ({
    title: `${day ? `Day ${day}` : 'Today'} is almost done`,
    body: 'One tap to check in.',
  }),
  () => ({ title: 'How did today go?', body: 'Check in, whatever happened today.' }),
  () => ({ title: 'Your star for today', body: 'Check in to add it.' }),
  () => ({ title: 'Before you wind down', body: 'Check in and see your progress.' }),
]

/**
 * The first two weeks: one theme per programme day, sent in the heads-up's
 * slot and time. Each is one pattern from the 36 quit stories (n of 36 in the
 * comment) or a trial; days without a theme get the plain heads-up with
 * the day's tip. Approved by Jakub 2026-12-14 (research page, #wording).
 */
export interface DayTheme {
  title: string
  body: string
  /** Where a tap opens: the craving screen for coping themes, else Today or Progress. */
  screen: 'sos' | 'index' | 'progress'
}

export const DAY_THEMES: Readonly<Record<number, DayTheme>> = {
  // First tests came within hours; if-then plans OR 1.70 (McWilliams 2019).
  1: { title: 'Your first day', body: 'Pick one thing to do when a craving hits.', screen: 'sos' },
  // 14 removed every vape; 8 went back to a binned one.
  2: { title: 'Clear out your vapes', body: 'Check your bag, car and drawers.', screen: 'index' },
  // 20 had a witness or a stake.
  3: { title: 'Tell one person', body: "Text someone you trust how it's going.", screen: 'index' },
  // 16 used a hand or mouth substitute; Smokefree.
  4: { title: 'Busy hands', body: 'Gum, ice water, or something to hold.', screen: 'sos' },
  // 15 tested by other people vaping, 11 by drinks; Smokefree's line.
  5: {
    title: 'Have your line ready',
    body: 'Offered one? "No thanks, I don\'t vape."',
    screen: 'index',
  },
  // 16 felt an empty slot in the day.
  6: { title: 'Plan a replacement', body: 'When do you miss vaping most?', screen: 'index' },
  // 14 had hard moments after week 1: no "hardest week" claim. Programme
  // day 7 is six days after setup, so no day count in the body.
  7: { title: 'One week in', body: "Day 7. Look how far you've come.", screen: 'index' },
  // 62% of self-quitting smokers back by day 14; 14 hard after week 1.
  8: { title: 'Week two', body: "Some days are harder. That's normal.", screen: 'index' },
  // Reaching for an empty pocket, several stories.
  10: { title: 'Empty hand?', body: 'Grab a pen, a stress ball, anything.', screen: 'sos' },
  // 15 tested by someone else's vape.
  12: { title: 'Vapes around you', body: 'Ask friends not to offer you one.', screen: 'index' },
  // 8 kept a visible number.
  14: { title: 'Two weeks in', body: "See how much money you've saved.", screen: 'progress' },
}

/**
 * The same days for someone who stopped before they installed the app: no
 * "first day" or "one week in" to a person who is a month in. Same advice,
 * no count of their time without a vape. Days not listed fit everyone.
 * (Jakub, 2026-12-27: "tailor them so they make sense".)
 */
export const HEAD_START_THEMES: Readonly<Record<number, DayTheme>> = {
  1: { title: 'Be ready for cravings', body: 'Pick one thing to do when one hits.', screen: 'sos' },
  2: { title: 'Any old vapes left?', body: DAY_THEMES[2].body, screen: 'index' },
  7: { title: 'Your first week here', body: "Look how far you've come.", screen: 'index' },
  8: {
    title: 'Some days are harder',
    body: "That's normal. One craving at a time.",
    screen: 'index',
  },
  14: {
    title: 'Look what you saved',
    body: "Money you didn't spend on vaping.",
    screen: 'progress',
  },
}

/** The day whose theme is about the money saved. */
const SAVINGS_DAY = 14

/** The theme of a programme day and its analytics name; undefined on days without one. */
function themeFor(dayNo: number, headStart: boolean, hasSpend: boolean) {
  if (dayNo === SAVINGS_DAY && !hasSpend) return undefined
  const own = headStart ? HEAD_START_THEMES[dayNo] : undefined
  const theme = own ?? DAY_THEMES[dayNo]
  return theme && { ...theme, template: own ? `day.${dayNo}.headStart` : `day.${dayNo}` }
}

/** A question, so it stays true when the window has already begun (Morning). */
export function riskTitle(label: string): string {
  return `${label} cravings ahead?`
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean)
}

/**
 * One coping step, in at most RISK_BODY_MAX_WORDS words. Step only: the
 * user's reason stays off the lock screen. Never moralising: no "remember
 * why", no "don't".
 */
export function riskWindowBody(tip: string): string {
  return words(tip).slice(0, RISK_BODY_MAX_WORDS).join(' ')
}

function validDate(iso: string | null): Date | null {
  const date = iso ? new Date(iso) : null
  return date && Number.isFinite(date.getTime()) ? date : null
}

function dayNumber(startedAt: string | null, at: Date): number {
  const start = validDate(startedAt)
  if (!start) return 1
  const a = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12).getTime()
  const b = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 12).getTime()
  return Math.max(1, Math.round((b - a) / MS_PER_DAY) + 1)
}

const ANNIVERSARIES = [
  {
    days: 7,
    // Counts from the run (last slip), so it may claim the vape-free days.
    title: 'One week',
    body: 'Seven days without a vape.',
  },
  {
    days: 30,
    title: 'One month',
    body: 'A month vape-free. Look at how far the cravings have come.',
  },
  { days: 90, title: 'Three months', body: 'Ninety days. This is a habit now, not an effort.' },
  { days: 365, title: 'One year', body: 'A full year without vaping.' },
] as const

/** `at`, moved to QUIET_BEFORE_HOUR or QUIET_AFTER_HOUR on its day when outside them. */
function intoWakingHours(at: Date): Date {
  if (at.getHours() < QUIET_BEFORE_HOUR) return atLocal(at, 0, QUIET_BEFORE_HOUR, 0)
  if (at.getHours() >= QUIET_AFTER_HOUR) return atLocal(at, 0, QUIET_AFTER_HOUR, 0)
  return at
}

/**
 * A milestone's push, never at night and never before it is true: outside
 * waking hours it waits for the next morning (moving it earlier would claim
 * "seven days" too soon).
 */
function milestoneTime(at: Date): Date {
  if (at.getHours() < QUIET_BEFORE_HOUR) return atLocal(at, 0, QUIET_BEFORE_HOUR, 0)
  if (at.getHours() >= QUIET_AFTER_HOUR) return atLocal(at, 1, QUIET_BEFORE_HOUR, 0)
  return at
}

/** Every candidate push before the cap and the `until` cut. */
function candidates(input: PlanInput): PlannedNotification[] {
  const { now, runStart, riskWindow } = input
  const out: PlannedNotification[] = []

  // Daily: close the day, and the risk-window heads-up, for the horizon.
  const { hour, minute } = parseTimeString(input.reminderTime)
  const headStart = programDayMisleads(input.quitDate, input.programStartedAt)
  const calm = (input.calmStreak ?? 0) >= CALM_STREAK_DAYS
  for (let offset = 0; offset < HORIZON_DAYS; offset++) {
    const dayAt = atLocal(now, offset, 12, 0)
    const day = localDayIndex(dayAt)
    const dayNo = dayNumber(input.programStartedAt, dayAt)
    if (!(offset === 0 && input.closedToday)) {
      const t = day % CHECK_IN_TEMPLATES.length
      const { title, body } = CHECK_IN_TEMPLATES[t](headStart ? null : dayNo)
      out.push({
        type: 'checkInReminder',
        fireAt: atLocal(now, offset, hour, checkInMinute(hour, minute, day)),
        title,
        body,
        data: { type: 'checkInReminder', screen: 'checkin', template: `checkIn.${t}` },
      })
    }
    const thinned = calm && dayNo > ALWAYS_RISK_FIRST_DAYS && day % CALM_RISK_EVERY_DAYS !== 0
    if (riskWindow && !thinned) {
      let total = riskWindow.start * 60 - pickForDay(RISK_LEAD_MIN, day, 2)
      // A window that starts before the floor (Morning, 05:00) cannot be
      // warned ahead of: send at the floor, worded for a window already open.
      const early = total < RISK_WINDOW_NUDGE_FLOOR_HOUR * 60
      if (early) {
        total = RISK_WINDOW_NUDGE_FLOOR_HOUR * 60 + pickForDay(CHECK_IN_OFFSETS_MIN, day, 3)
      }
      const theme = themeFor(dayNo, headStart, input.hasSpend !== false)
      out.push({
        type: 'riskWindow',
        fireAt: atLocal(now, offset, 0, total),
        title: theme ? theme.title : riskTitle(riskWindow.label),
        body: theme ? theme.body : riskWindowBody(shortTipForDay(dayNo)),
        data: {
          type: 'riskWindow',
          screen: theme ? theme.screen : 'sos',
          windowLabel: riskWindow.label,
          template: theme ? theme.template : 'risk.0',
        },
      })
    }
  }

  // Away from the app for 48 hours: the first evening close after that
  // becomes the quick check-in, at the close's time (no extra push, and
  // never at night the way "now + 48 h" could land).
  const awayMs = now.getTime() + 48 * MS_PER_HOUR
  const away = out
    .filter((n) => n.type === 'checkInReminder' && n.fireAt.getTime() >= awayMs)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())[0]
  if (away) {
    away.type = 'inactivity'
    away.title = 'How are the cravings?'
    away.body = "It's been 2 days. Tap to check in."
    away.data = { type: 'inactivity', screen: 'checkin' }
  }
  // Seven days away: "Your days still count", moved into waking hours.
  out.push({
    type: 'reactivation',
    fireAt: intoWakingHours(new Date(now.getTime() + 7 * MS_PER_DAY)),
    title: 'Your days still count',
    body: "Open the app whenever you're ready.",
    data: { type: 'reactivation', screen: 'index' },
  })

  // The morning after onboarding, for users with no craving time: day 2's
  // theme. With one, the heads-up carries it, so none here (a closed
  // evening could otherwise leave room for the same push twice).
  const started = validDate(input.programStartedAt)
  if (started && !riskWindow) {
    const theme = headStart ? HEAD_START_THEMES[2] : DAY_THEMES[2]
    out.push({
      type: 'dayTwo',
      fireAt: atLocal(started, 1, DAY_TWO_HOUR, DAY_TWO_MINUTE),
      title: theme.title,
      body: theme.body,
      data: { type: 'dayTwo', screen: 'index' },
    })
  }
  // Hour 48 of the free window, moved into waking hours (F25: no surprise).
  const freeFrom = validDate(input.onboardedAt)
  if (freeFrom && input.until) {
    out.push({
      type: 'freeWindowEnding',
      fireAt: intoWakingHours(new Date(freeFrom.getTime() + 48 * MS_PER_HOUR)),
      title: 'Free days end tomorrow',
      body: 'Your progress stays saved.',
      data: { type: 'freeWindowEnding', screen: 'index' },
    })
  }

  if (runStart) {
    for (const stage of TIMELINE) {
      if (stage.hours < STAGE_ALERT_MIN_HOURS) continue
      out.push({
        type: 'stage',
        fireAt: milestoneTime(new Date(runStart.getTime() + stage.hours * MS_PER_HOUR)),
        title: stage.push?.title ?? stage.title,
        body: stage.push?.body ?? stage.body,
        data: { type: 'stage', stageId: stage.id, screen: 'progress' },
      })
    }
    for (const a of ANNIVERSARIES) {
      out.push({
        type: 'anniversary',
        fireAt: milestoneTime(new Date(runStart.getTime() + a.days * MS_PER_DAY)),
        title: a.title,
        body: a.body,
        data: { type: 'anniversary', days: a.days, screen: 'index' },
      })
    }
  }

  // After a slip "Your days still count" and "One week" land on the same
  // minute a week later: the milestone first, the other an hour after it.
  const still = out.find((n) => n.type === 'reactivation')
  const clash = out.some(
    (n) =>
      (n.type === 'anniversary' || n.type === 'stage') &&
      still &&
      Math.abs(n.fireAt.getTime() - still.fireAt.getTime()) < 60_000,
  )
  if (still && clash) still.fireAt = new Date(still.fireAt.getTime() + MS_PER_HOUR)

  return out
}

/** Slot priority of `n`; the heads-up leads in the first programme days. */
function rank(n: PlannedNotification, input: PlanInput): number {
  if (riskLeads(input, n.fireAt)) {
    if (n.type === 'riskWindow') return EARLY_RISK_PRIORITY
    if (n.type === 'anniversary') return EARLY_ANNIVERSARY_PRIORITY
  }
  return PRIORITY[n.type]
}

/** True on the first programme days of someone with a craving time: the heads-up owns the moment slot. */
function riskLeads(input: PlanInput, at: Date): boolean {
  return (
    input.riskWindow !== null && dayNumber(input.programStartedAt, at) <= ALWAYS_RISK_FIRST_DAYS
  )
}

function inEveningSlot(input: PlanInput, type: NotificationType, at: Date): boolean {
  return EVENING_SLOT.has(type) || (type === 'anniversary' && riskLeads(input, at))
}

/**
 * The plan: future pushes before `until`, at most DAILY_CAP per local day
 * (one evening slot, one moment slot, see the module doc), in time order.
 * Pushes already sent that day (`sentAt`) count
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
  // Per day: how many were sent, and which slots they are known to have used.
  const sentPerDay = new Map<string, { total: number; evening: boolean; moment: boolean }>()
  for (const entry of input.sentAt ?? []) {
    const { at, type } = entry instanceof Date ? { at: entry, type: undefined } : entry
    if (!(at.getTime() <= nowMs)) continue
    const key = localDateKey(at)
    const day = sentPerDay.get(key) ?? { total: 0, evening: false, moment: false }
    day.total++
    if (type !== undefined && type in PRIORITY) {
      if (inEveningSlot(input, type as NotificationType, at)) day.evening = true
      else day.moment = true
    }
    sentPerDay.set(key, day)
  }
  const kept: PlannedNotification[] = []
  const byRank = (a: PlannedNotification, b: PlannedNotification) =>
    rank(a, input) - rank(b, input) || a.fireAt.getTime() - b.fireAt.getTime()
  for (const [key, day] of byDay) {
    day.sort(byRank)
    const sent = sentPerDay.get(key) ?? { total: 0, evening: false, moment: false }
    // A slot already used by a push sent today is not filled again first.
    const evening = sent.evening
      ? undefined
      : day.find((n) => inEveningSlot(input, n.type, n.fireAt))
    const moment = sent.moment
      ? undefined
      : day.find((n) => !inEveningSlot(input, n.type, n.fireAt))
    // Slot winners first (evening, then moment), then runners-up in rank order.
    const winners = [evening, moment].filter((n): n is PlannedNotification => !!n)
    const order = [...winners, ...day.filter((n) => !winners.includes(n))]
    kept.push(...order.slice(0, Math.max(0, DAILY_CAP - sent.total)))
  }
  return kept.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
}

/**
 * Nothing may fire at or after this. A subscriber has no deadline; anyone
 * else gets the end of the free window, or "now" (nothing at all) when the
 * window start is unknown. Before StoreKit has reported a status the user is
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
