/**
 * Logs Store - Tracks vaping logs and recovery events
 */

import * as ExpoCrypto from 'expo-crypto'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import { localDateKey, localDayStart } from '@/utils/quit'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * - `checkIn`: the daily "how was today" (remake). One per local day.
 * - `dailyCheckIn`: legacy entry the original app wrote at onboarding; shown as
 *   "Started" and otherwise ignored.
 * - `cravingResisted`: the user rode out a craving in SOS.
 * - `relapse`: a slip. Restarts the current run only.
 * - `commit`: "Today, I don't vape" (daily loop, 2026-12). One per local
 *   day, keyed by `day`, which can be tomorrow ("Commit to tomorrow" at the
 *   end of the slip flow). Never counts toward time, money or stars; the logs
 *   screen hides it.
 */
export const LOG_ENTRY_TYPES = [
  'checkIn',
  'dailyCheckIn',
  'cravingResisted',
  'relapse',
  'commit',
] as const
export type LogEntryType = (typeof LOG_ENTRY_TYPES)[number]

/** Cravings today, as a bucket: 0 = none, 1 = 1-2, 2 = 3-5, 3 = 6+. */
export type CravingBucket = 0 | 1 | 2 | 3

export const CRAVING_BUCKETS: { id: CravingBucket; label: string }[] = [
  { id: 0, label: 'None' },
  { id: 1, label: '1-2' },
  { id: 2, label: '3-5' },
  { id: 3, label: '6+' },
]

/** Mood today, 1 (rough) to 5 (great). */
export type Mood = 1 | 2 | 3 | 4 | 5

export const MOODS: { id: Mood; label: string }[] = [
  { id: 1, label: 'Rough' },
  { id: 2, label: 'Low' },
  { id: 3, label: 'Okay' },
  { id: 4, label: 'Good' },
  { id: 5, label: 'Great' },
]

/** What the user did to get through a craving. */
export const TACTICS = [
  'Breathing',
  'Cold water',
  'A walk',
  'Gum or mints',
  'Texted someone',
  'Brushed teeth',
  'Waited it out',
] as const
export type Tactic = (typeof TACTICS)[number]

/**
 * A tactic as something to do, for if-then plans ("When stress hits, I'll
 * take a walk"). The TACTICS labels are past tense because they log what
 * worked; a plan needs the action.
 */
export const TACTIC_ACTION: Record<Tactic, string> = {
  Breathing: 'breathe slowly',
  'Cold water': 'drink cold water',
  'A walk': 'take a walk',
  'Gum or mints': 'chew gum or a mint',
  'Texted someone': 'text someone',
  'Brushed teeth': 'brush my teeth',
  'Waited it out': 'wait it out',
}

const TACTIC_SET: ReadonlySet<string> = new Set(TACTICS)

export function isTactic(value: unknown): value is Tactic {
  return typeof value === 'string' && TACTIC_SET.has(value)
}

/** The action with a capital letter, for chips. */
export function tacticChip(t: Tactic): string {
  const a = TACTIC_ACTION[t]
  return a.charAt(0).toUpperCase() + a.slice(1)
}

/**
 * Retired entry type: nothing in the UI ever wrote it (the relapse flow covers
 * slips), so it could never hold real data. Kept only so rehydration can
 * purge rows older builds might still have sitting in AsyncStorage.
 */
const RETIRED_ENTRY_TYPE = 'cravingLost'

/**
 * Rehydration purge for retired entry types. Pure so the migration stays
 * deterministic and testable.
 */
export function purgeLegacyCravingLostLogs(logs: VapingLog[]): VapingLog[] {
  return logs.filter((log) => (log.entryType as string) !== RETIRED_ENTRY_TYPE)
}

/** A flight moves the local date by at most about 26 hours. */
const DAY_UNSURE_MS = 36 * 60 * 60 * 1000

/**
 * Check-ins saved before the day was stored with them get it now, from their
 * moment, while the phone is most likely still in the zone they were made in.
 * Not the last hours' ones: the user may have just landed.
 */
export function stampCheckInDays(logs: VapingLog[], now: Date): VapingLog[] {
  return logs.map((log) => {
    if (log.entryType !== 'checkIn' || log.day) return log
    const at = new Date(log.timestamp)
    if (!(now.getTime() - at.getTime() > DAY_UNSURE_MS)) return log
    return { ...log, day: localDateKey(at) }
  })
}

/**
 * Slips saved before their day's midnight was stored get it now, in the zone
 * the phone is in: possibly an hour count off after a flight, but fixed from
 * then on, so the totals never move with the next one.
 */
export function stampSlipDayStarts(logs: VapingLog[]): VapingLog[] {
  return logs.map((log) => {
    if (log.entryType !== 'relapse' || log.dayStart) return log
    const at = new Date(log.timestamp)
    if (!Number.isFinite(at.getTime())) return log
    return { ...log, dayStart: localDayStart(at).toISOString() }
  })
}

const KNOWN_ENTRY_TYPES: ReadonlySet<string> = new Set(LOG_ENTRY_TYPES)

/**
 * Keeps only rows whose entry type this build knows. A newer build can write
 * types an older one has no title for (after a rollback, its log screen would
 * crash on them), so every load drops them. It runs in persist's `merge`, on
 * every rehydrate, so it needs no version bump to take effect.
 */
export function dropUnknownLogTypes(logs: unknown): VapingLog[] {
  if (!Array.isArray(logs)) return []
  return logs.filter(
    (log): log is VapingLog =>
      log != null && typeof log === 'object' && KNOWN_ENTRY_TYPES.has((log as VapingLog).entryType),
  )
}

/**
 * Craving triggers. Kept as a static enum (not free-text) so we can compute
 * trend patterns on the dashboard without needing NLP.
 *
 * Labels are in vapers' own words (2026-12, round 2 research: drink,
 * hands/mouth, stress, driving or a work break, waking). The ids are stored
 * in logs and profiles, so an id never changes meaning by much: `routine`
 * ("Habit loop") became "A break or the drive", the same moment named the
 * way people say it. New moments get new ids.
 *
 * `moment` finishes "When …, I'll …" (if-then plans, docs/psychology.md).
 */
export type CravingTrigger =
  | 'stress'
  | 'afterMeal'
  | 'social'
  | 'boredom'
  | 'alcohol'
  | 'routine'
  | 'waking'
  | 'handsMouth'
  | 'emotional'
  | 'other'

export const CRAVING_TRIGGERS: { id: CravingTrigger; label: string; moment: string }[] = [
  { id: 'stress', label: 'Stress', moment: 'stress hits' },
  { id: 'alcohol', label: 'Drinking', moment: "I'm drinking" },
  { id: 'social', label: 'Friends who vape', moment: "I'm with friends who vape" },
  { id: 'routine', label: 'A break or the drive', moment: "I'm on a break or driving" },
  { id: 'waking', label: 'Waking up', moment: 'I wake up' },
  { id: 'handsMouth', label: 'Hands want something', moment: 'my hands want something' },
  { id: 'boredom', label: 'Bored', moment: "I'm bored" },
  { id: 'afterMeal', label: 'After eating', moment: 'I finish eating' },
  { id: 'emotional', label: 'Low or upset', moment: "I'm low or upset" },
  { id: 'other', label: 'Other', moment: 'a craving hits' },
]

const TRIGGER_IDS: ReadonlySet<string> = new Set(CRAVING_TRIGGERS.map((t) => t.id))

export function isCravingTrigger(value: unknown): value is CravingTrigger {
  return typeof value === 'string' && TRIGGER_IDS.has(value)
}

export function triggerInfo(id: CravingTrigger) {
  return CRAVING_TRIGGERS.find((t) => t.id === id) ?? CRAVING_TRIGGERS[CRAVING_TRIGGERS.length - 1]
}

/**
 * HALT check — brief self-assessment capturing the user's state at the moment
 * of a craving (Hungry / Angry / Lonely / Tired). Multi-select.
 */
export type HaltState = 'hungry' | 'angry' | 'lonely' | 'tired'

export const HALT_OPTIONS: { id: HaltState; label: string }[] = [
  { id: 'hungry', label: 'Hungry' },
  { id: 'angry', label: 'Angry' },
  { id: 'lonely', label: 'Lonely' },
  { id: 'tired', label: 'Tired' },
]

export interface VapingLog {
  id: string
  timestamp: string // ISO string
  entryType: LogEntryType
  note?: string
  cravingIntensity?: number // 1-10
  trigger?: CravingTrigger
  halt?: HaltState[]
  /** checkIn only */
  cravings?: CravingBucket
  /** checkIn only */
  mood?: Mood
  /** cravingResisted: what helped. commit: the plan for next time (from the slip flow). */
  tactic?: Tactic
  /** Local day (YYYY-MM-DD). commit: the day it is for. checkIn: the day it closed. */
  day?: string
  /** relapse only: local midnight (ISO) of the day it happened, where it happened. */
  dayStart?: string
}

export interface AddLogOptions {
  note?: string
  cravingIntensity?: number
  trigger?: CravingTrigger
  halt?: HaltState[]
  cravings?: CravingBucket
  mood?: Mood
  tactic?: Tactic
}

interface LogsState {
  logs: VapingLog[]

  // Actions
  addLog: (type: LogEntryType, options?: AddLogOptions) => void
  /**
   * Closes `day` (today unless given), replacing an earlier check-in for that day.
   * One without a stored day is kept: after a flight it may be another day's.
   */
  saveCheckIn: (cravings: CravingBucket, mood: Mood, day?: Date) => void
  /**
   * Commit to a local day (YYYY-MM-DD). A second commit for the same day
   * replaces the first, keeping a plan the new one does not carry.
   */
  saveCommit: (day: string, plan?: Tactic) => void
  removeLog: (id: string) => void
  clearLogs: () => void

  // Computed
  getCravingsResisted: () => number
  getRelapseCount: () => number
  getRecentTriggers: (days?: number) => Partial<Record<CravingTrigger, number>>
  getMostRecentLog: (type: LogEntryType) => VapingLog | undefined
}

function generateId(): string {
  return ExpoCrypto.randomUUID()
}

export const useLogsStore = create<LogsState>()(
  persist(
    (set, get) => ({
      logs: [],

      addLog: (type, options = {}) => {
        const now = new Date()
        const log: VapingLog = {
          id: generateId(),
          timestamp: now.toISOString(),
          entryType: type,
          dayStart: type === 'relapse' ? localDayStart(now).toISOString() : undefined,
          note: options.note,
          cravingIntensity: options.cravingIntensity,
          trigger: options.trigger,
          halt: options.halt,
          cravings: options.cravings,
          mood: options.mood,
          tactic: options.tactic,
        }

        set((state) => ({
          logs: [log, ...state.logs],
        }))
      },

      saveCheckIn: (cravings, mood, closes) => {
        const now = new Date()
        const day = localDateKey(closes ?? now)
        const log: VapingLog = {
          id: generateId(),
          timestamp: now.toISOString(),
          entryType: 'checkIn',
          day,
          cravings,
          mood,
        }
        set((state) => ({
          logs: [log, ...state.logs.filter((l) => !(l.entryType === 'checkIn' && l.day === day))],
        }))
      },

      saveCommit: (day, plan) => {
        const previous = get().logs.find((l) => l.entryType === 'commit' && l.day === day)
        const log: VapingLog = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          entryType: 'commit',
          day,
          tactic: plan ?? previous?.tactic,
        }
        set((state) => ({
          logs: [log, ...state.logs.filter((l) => !(l.entryType === 'commit' && l.day === day))],
        }))
      },

      removeLog: (id) => {
        set((state) => ({ logs: state.logs.filter((l) => l.id !== id) }))
      },

      clearLogs: () => {
        set({ logs: [] })
      },

      getCravingsResisted: () => {
        return get().logs.filter((log) => log.entryType === 'cravingResisted').length
      },

      getRelapseCount: () => {
        return get().logs.filter((log) => log.entryType === 'relapse').length
      },

      /**
       * Tally triggers over the last `days` days (default 30). Returns a sparse
       * record — only triggers seen appear. Dashboard uses this to surface the
       * user's top trigger; insights util groups it with time-of-day analysis.
       */
      getRecentTriggers: (days = 30) => {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
        const counts: Partial<Record<CravingTrigger, number>> = {}
        for (const log of get().logs) {
          if (!log.trigger) continue
          if (new Date(log.timestamp).getTime() < cutoff) continue
          counts[log.trigger] = (counts[log.trigger] ?? 0) + 1
        }
        return counts
      },

      getMostRecentLog: (type) => {
        return get().logs.find((log) => log.entryType === type)
      },
    }),
    {
      name: 'vaping-logs',
      // v0 -> v1: drop rows of the retired entry type so the narrowed
      // LogEntryType union stays honest on installs that predate the removal.
      // v1 -> v2: check-ins get the local day they closed.
      // v2 -> v3: slips get the midnight their day began at.
      version: 3,
      migrate: (persisted) => {
        if (!persisted || typeof persisted !== 'object') return persisted as LogsState
        const state = persisted as LogsState
        if (!Array.isArray(state.logs)) return state
        return {
          ...state,
          logs: stampSlipDayStarts(
            stampCheckInDays(purgeLegacyCravingLostLogs(state.logs), new Date()),
          ),
        }
      },
      // Every load, after any migration: only rows this build can show.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<LogsState>
        return { ...current, ...saved, logs: dropUnknownLogTypes(saved.logs ?? current.logs) }
      },
      storage: createJSONStorage(() => asyncStorageAdapter),
    },
  ),
)

export function getLogTitle(type: LogEntryType): string {
  switch (type) {
    case 'checkIn':
      return 'Check-in'
    case 'dailyCheckIn':
      return 'Started'
    case 'cravingResisted':
      return 'Craving beaten'
    case 'relapse':
      return 'Slip'
    case 'commit':
      return 'Commitment'
  }
}
