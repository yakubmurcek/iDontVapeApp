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
import { checkInForDay, daysBefore } from '@/utils/checkins'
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

export type TodayCardState =
  | { kind: 'commit'; day: number | null; step: DailyStep | undefined }
  | { kind: 'step'; day: number | null; step: DailyStep | undefined; plan: Tactic | undefined }
  | { kind: 'closed'; day: number | null }

/**
 * What the Today card shows:
 * - `commit`: nothing done today yet ("Today I'm not vaping. I'm in").
 * - `step`: committed, day still open: today's step and "Close the day".
 * - `closed`: today's check-in exists ("Day closed. See you tomorrow").
 * Closing without committing still closes the day: the evening act counts.
 */
export function todayCardState(input: {
  logs: VapingLog[]
  now: Date
  onboardedAt: string | null
}): TodayCardState {
  const { logs, now } = input
  const day = dayIndexSince(input.onboardedAt, now)
  if (checkInForDay(logs, now)) return { kind: 'closed', day }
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
    if (log.entryType === 'checkIn') days.add(localDateKey(new Date(log.timestamp)))
    else if (log.entryType === 'cravingResisted') cravingsBeaten++
  }
  return { closedDays: days.size, cravingsBeaten }
}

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
  /** Points across the drawn star shape. */
  size: number
}

/** Small deterministic PRNG (mulberry32): same seed, same sky on every device. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Sky only: above y 38% and outside the cloud (an ellipse around the middle
 * of the scene picture, `assets/images/cloud/scene-interim.png`).
 */
function inSky(x: number, y: number): boolean {
  if (y < 6 || y > 38 || x < 4 || x > 96) return false
  const dx = (x - 49) / 33
  const dy = (y - 50) / 40
  return dx * dx + dy * dy > 1
}

const MIN_GAP = 5.5

/**
 * 2 x STAR_CAP_PER_KIND seeded sky positions with a minimum gap between them.
 * Days take the even slots and cravings the odd ones, so the two kinds never
 * share a position and neither shifts when the other grows.
 */
export const STAR_SLOTS: readonly { x: number; y: number }[] = (() => {
  const rand = mulberry32(20261201)
  const slots: { x: number; y: number }[] = []
  let gap = MIN_GAP
  for (let attempts = 0; slots.length < STAR_CAP_PER_KIND * 2; attempts++) {
    // Relax the gap rather than loop forever if the sky is ever made smaller.
    if (attempts > 0 && attempts % 4000 === 0) gap *= 0.85
    const x = 4 + rand() * 92
    const y = 6 + rand() * 32
    if (!inSky(x, y)) continue
    if (slots.some((s) => Math.hypot(s.x - x, (s.y - y) * 1.8) < gap)) continue
    slots.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })
  }
  return slots
})()

export function starField(counts: StarCounts): StarSpec[] {
  const stars: StarSpec[] = []
  const days = Math.min(STAR_CAP_PER_KIND, Math.max(0, counts.closedDays))
  const cravings = Math.min(STAR_CAP_PER_KIND, Math.max(0, counts.cravingsBeaten))
  for (let i = 0; i < days; i++) {
    const slot = STAR_SLOTS[i * 2]
    stars.push({ key: `d${i}`, kind: 'day', index: i, x: slot.x, y: slot.y, size: 15 })
  }
  for (let i = 0; i < cravings; i++) {
    const slot = STAR_SLOTS[i * 2 + 1]
    stars.push({ key: `c${i}`, kind: 'craving', index: i, x: slot.x, y: slot.y, size: 18 })
  }
  return stars
}

// ---------------------------------------------------------------------------
// Cloud stage art
// ---------------------------------------------------------------------------

/**
 * Days of TOTAL vape-free time at which the cloud art moves to its next stage
 * (the five owner renders, day 1 to day 90). Keyed to the highest total ever
 * reached, so a slip never makes the cloud regress (F10). Until the renders
 * arrive every stage uses the interim picture.
 */
export const CLOUD_STAGE_DAYS = [0, 3, 7, 30, 90] as const

export function cloudStageIndex(peakTotalDays: number): number {
  let index = 0
  CLOUD_STAGE_DAYS.forEach((d, i) => {
    if (peakTotalDays >= d) index = i
  })
  return index
}
