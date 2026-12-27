/**
 * The daily loop on Today (docs/PLAYBOOK_APPLIED.md §2): commit to today,
 * get today's step, close the day. Pure helpers over the logs, so every state
 * the Today card can be in is unit-tested without a renderer.
 *
 * - A day is "closed" when it has a check-in (the existing "How was today?").
 *   No separate log type: the check-in already is the evening close.
 * - A commitment is a `commit` log entry keyed by its local day, so "Commit to
 *   tomorrow" after a slip can be made the night before.
 * - Stars: one per closed day and one per craving beaten. Nothing removes a
 *   star (a slip never does), and positions are seeded, so a star keeps its
 *   place as the sky fills up.
 */
import { stepForDay, type DailyStep } from '@/constants/steps'
import type { Tactic, VapingLog } from '@/store/logsStore'
import { checkInForDay, daysBefore, logDayKey } from '@/utils/checkins'
import { MS_PER_DAY, localDateKey } from '@/utils/quit'

/**
 * 1-based local calendar day since `startIso` (the day of onboarding is day
 * 1). Calendar days, not 24 h blocks, so the step changes at midnight. null
 * without a valid start.
 */
export function dayIndexSince(startIso: string | null, now: Date): number | null {
  if (!startIso) return null
  const start = new Date(startIso)
  if (!Number.isFinite(start.getTime())) return null
  const a = daysBefore(start, 0).getTime()
  const b = daysBefore(now, 0).getTime()
  return Math.max(1, Math.round((b - a) / MS_PER_DAY) + 1)
}

/** The commitment for a local day key, if any. */
export function commitForDay(logs: VapingLog[], dayKey: string): VapingLog | undefined {
  return logs.find((l) => l.entryType === 'commit' && l.day === dayKey)
}

/** Local day key of the day after `now`. */
export function tomorrowKey(now: Date): string {
  return localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12))
}

/** Before this hour, "tomorrow" means the day that has just started. */
export const NIGHT_ENDS_HOUR = 4

/**
 * The day "Commit to tomorrow" is for: the next calendar day, except in the
 * small hours, when the user means the day that has just begun.
 */
export function commitToTomorrowKey(now: Date): string {
  return now.getHours() < NIGHT_ENDS_HOUR ? localDateKey(now) : tomorrowKey(now)
}

/**
 * The day a check-in closes: today, except in the small hours, when it is the
 * evening that just ended (the same rule as above). Never a day before the user
 * started with the app.
 */
export function checkInDay(now: Date, startedAt: string | null): Date {
  const today = daysBefore(now, 0)
  if (now.getHours() >= NIGHT_ENDS_HOUR) return today
  const yesterday = daysBefore(now, 1)
  const start = startedAt ? localDateKey(new Date(startedAt)) : ''
  return localDateKey(yesterday) < start ? today : yesterday
}

export type TodayCardState =
  | { kind: 'commit'; day: number | null; step: DailyStep | undefined }
  | { kind: 'step'; day: number | null; step: DailyStep | undefined; plan: Tactic | undefined }
  | { kind: 'closed'; day: number | null }

/**
 * What the Today card shows:
 * - `commit`: nothing done today yet ("Today, I don't vape. I'm in").
 * - `step`: committed, day still open: today's step and "Close the day". In
 *   the small hours the evening before, while it is still open, comes first.
 * - `closed`: today's check-in exists ("Day closed. See you tomorrow"). In the
 *   small hours that is the check-in for the evening that just ended (checkInDay).
 * Closing without committing still closes the day: the evening act counts.
 */
export function todayCardState(input: {
  logs: VapingLog[]
  now: Date
  startedAt: string | null
}): TodayCardState {
  const { logs, now } = input
  const day = dayIndexSince(input.startedAt, now)
  const closing = checkInDay(now, input.startedAt)
  if (checkInForDay(logs, closing)) {
    return { kind: 'closed', day: dayIndexSince(input.startedAt, closing) }
  }
  // Past midnight an evening they committed to can still be closed, until the
  // night is over: keep showing that day, or its "Close the day" is gone.
  const lateCommit = commitForDay(logs, localDateKey(closing))
  if (lateCommit) {
    const closingDay = dayIndexSince(input.startedAt, closing)
    return {
      kind: 'step',
      day: closingDay,
      step: closingDay === null ? undefined : stepForDay(closingDay),
      // A plan picked after midnight (a slip, then "Commit to tomorrow") is newer.
      plan: commitForDay(logs, localDateKey(now))?.tactic ?? lateCommit.tactic,
    }
  }
  const step = day === null ? undefined : stepForDay(day)
  const commit = commitForDay(logs, localDateKey(now))
  if (!commit) return { kind: 'commit', day, step }
  return { kind: 'step', day, step, plan: commit.tactic }
}

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

export interface StarCounts {
  /** Distinct local days with a check-in. */
  closedDays: number
  /** Cravings beaten in SOS. */
  cravingsBeaten: number
}

export function starCounts(logs: VapingLog[]): StarCounts {
  const days = new Set<string>()
  let cravingsBeaten = 0
  for (const log of logs) {
    if (log.entryType === 'checkIn') days.add(logDayKey(log))
    else if (log.entryType === 'cravingResisted') cravingsBeaten++
  }
  return { closedDays: days.size, cravingsBeaten }
}

/**
 * Only the newest stars sparkle; the older ones move back to small specks, so
 * the sky stays calm however many there are.
 */
export const STARS_NEAR = { day: 2, craving: 1 } as const
/** Most stars of each kind drawn, so the sky stays readable. */
export const STAR_CAP_PER_KIND = 20

export interface StarSpec {
  key: string
  kind: 'day' | 'craving'
  /** 0-based index within its kind (stable as the sky fills). */
  index: number
  /** Percent of the hero's width / height. */
  x: number
  y: number
  /** Points across the star shape while it is near. */
  size: number
  /** An older star: still there, but only a distant speck. */
  far: boolean
}

/**
 * Star layout rules, in points on the narrowest hero (an iPhone at 375 pt
 * wide; the hero is the scene picture's 852 x 478 shape). Positions are stored
 * in percent, so wider screens only spread the stars further apart.
 */
export const STAR_LAYOUT_WIDTH_PT = 375
export const HERO_HEIGHT_PER_WIDTH = 478 / 852
/**
 * Points across each kind of star shape (its soft glow is wider). The first
 * FULL_SIZE_STARS_PER_KIND of a kind are full size; later ones are born
 * smaller, like more distant stars, so a full sky stays airy. It keeps this
 * size until it moves back to a speck (STARS_NEAR).
 */
export const STAR_SIZE_PT = {
  day: { full: 15, later: 11 },
  craving: { full: 18, later: 13 },
} as const
export const FULL_SIZE_STARS_PER_KIND = 10
/** Clear space between the tips of any two stars. */
export const STAR_GAP_PT = 5
/** Clear space between a star's tips and the cloud, at every pose it reaches (CLOUD_REACH). */
export const STAR_CLOUD_CLEARANCE_PT = 4
/** Where star centres may go, in percent of the hero: under the headline, above the horizon. */
export const STAR_SKY = { left: 4, right: 96, top: 6, bottom: 40 } as const

/** Points across the star at `index` (0-based) of its kind. */
export function starSizePt(kind: 'day' | 'craving', index: number): number {
  return index < FULL_SIZE_STARS_PER_KIND ? STAR_SIZE_PT[kind].full : STAR_SIZE_PT[kind].later
}

/**
 * The sky's 2 x STAR_CAP_PER_KIND star positions, in percent of the hero.
 * Days take the even slots and cravings the odd ones, so the two kinds never
 * share a position and neither shifts when the other grows; the first slots
 * are spread out, so the first stars land apart. Laid out by
 * scripts/layout-stars.py from the rules above and the cloud's cut; the tests
 * check every pair and every slot against the cloud at its highest and widest.
 */
export const STAR_SLOTS: readonly { x: number; y: number }[] = [
  { x: 26.6, y: 23.0 },
  { x: 90.0, y: 6.1 },
  { x: 61.9, y: 11.3 },
  { x: 87.4, y: 40.0 },
  { x: 4.1, y: 9.8 },
  { x: 11.3, y: 38.0 },
  { x: 73.8, y: 24.6 },
  { x: 17.3, y: 8.7 },
  { x: 77.2, y: 6.7 },
  { x: 28.9, y: 6.1 },
  { x: 11.6, y: 26.2 },
  { x: 89.6, y: 23.5 },
  { x: 96.0, y: 9.2 },
  { x: 18.3, y: 39.2 },
  { x: 78.2, y: 31.4 },
  { x: 84.2, y: 30.0 },
  { x: 9.1, y: 14.9 },
  { x: 21.8, y: 29.3 },
  { x: 66.5, y: 6.1 },
  { x: 31.2, y: 16.7 },
  { x: 5.9, y: 30.5 },
  { x: 21.3, y: 19.1 },
  { x: 95.0, y: 27.2 },
  { x: 84.3, y: 7.0 },
  { x: 69.9, y: 17.6 },
  { x: 22.8, y: 6.1 },
  { x: 14.4, y: 17.1 },
  { x: 82.7, y: 20.5 },
  { x: 11.8, y: 6.5 },
  { x: 81.3, y: 39.2 },
  { x: 92.7, y: 15.8 },
  { x: 71.9, y: 6.2 },
  { x: 80.7, y: 12.9 },
  { x: 5.1, y: 21.7 },
  { x: 5.8, y: 38.8 },
  { x: 25.3, y: 13.9 },
  { x: 17.2, y: 23.5 },
  { x: 86.9, y: 14.4 },
  { x: 74.3, y: 15.4 },
  { x: 92.0, y: 34.0 },
]

export function starField(counts: StarCounts): StarSpec[] {
  const stars: StarSpec[] = []
  const days = Math.min(STAR_CAP_PER_KIND, Math.max(0, counts.closedDays))
  const cravings = Math.min(STAR_CAP_PER_KIND, Math.max(0, counts.cravingsBeaten))
  for (let i = 0; i < days; i++) {
    const slot = STAR_SLOTS[i * 2]
    stars.push({
      key: `d${i}`,
      kind: 'day',
      index: i,
      x: slot.x,
      y: slot.y,
      size: starSizePt('day', i),
      far: i < days - STARS_NEAR.day,
    })
  }
  for (let i = 0; i < cravings; i++) {
    const slot = STAR_SLOTS[i * 2 + 1]
    stars.push({
      key: `c${i}`,
      kind: 'craving',
      index: i,
      x: slot.x,
      y: slot.y,
      size: starSizePt('craving', i),
      far: i < cravings - STARS_NEAR.craving,
    })
  }
  return stars
}

/**
 * The small label on top of the Today card. Someone who stopped before they
 * installed the app gets no "Day 1" under their own "30 days".
 */
export function todayCardLabel(state: TodayCardState, headStart: boolean): string {
  const day = state.day && !headStart ? `Day ${state.day}` : null
  if (state.kind === 'closed') return `${day ?? 'Today'} · closed`
  if (state.kind === 'step' && state.step) return day ? `${day} · today's step` : "Today's step"
  return day ?? 'Today'
}

// ---------------------------------------------------------------------------
// Cloud stage art
// ---------------------------------------------------------------------------

/**
 * Days of TOTAL vape-free time at which the cloud art moves to its next stage
 * (the five owner renders, day 1 to day 90). The total never goes down, so a
 * slip never makes the cloud regress (F10). Until the renders arrive every
 * stage uses the interim picture.
 */
export const CLOUD_STAGE_DAYS = [0, 3, 7, 30, 90] as const

export function cloudStageIndex(totalDays: number): number {
  let index = 0
  CLOUD_STAGE_DAYS.forEach((d, i) => {
    if (totalDays >= d) index = i
  })
  return index
}
