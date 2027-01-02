/**
 * The user's quit profile: what they told us in onboarding and Settings.
 *
 * Nothing here is computed health data. Time and money are derived from this
 * profile plus the slip entries in the logs store, through `utils/quit.ts`.
 * Persisted as version 1; version 0 (the original Bio-Twin app) is migrated by
 * `utils/userMigration.ts`.
 */
import type { CravingTrigger } from '@/store/logsStore'
import { useLogsStore } from '@/store/logsStore'
import type { RiskWindow } from '@/store/onboardingStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import { MAX_WEEKLY_SPEND, shiftCalendarDays } from '@/utils/quit'
import { type MoneyGoal, type UserProfileV1, migrateUserProfileV0 } from '@/utils/userMigration'
import { type Plans, sanitizePlans, withPlan } from '@/utils/plans'
import type { Tactic } from '@/store/logsStore'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type { MoneyGoal }

export interface OnboardingResult {
  lastVapeAt: Date
  weeklySpend: number
  currency: string
  motivation: string
  triggers: CravingTrigger[]
  riskWindow: RiskWindow | null
  /** If-then plans made in onboarding (utils/plans.ts). */
  plans: Plans
}

export interface SlipContext {
  trigger?: CravingTrigger
  note?: string
}

interface UserState extends UserProfileV1 {
  /** If-then plans, one tactic per trigger (utils/plans.ts). Device only. */
  plans: Plans
  setPlan: (trigger: CravingTrigger, tactic: Tactic | null) => void
  completeOnboarding: (result: OnboardingResult) => void
  recordSlip: (context?: SlipContext) => void
  setQuitDate: (date: Date) => void
  /** Move the start by whole calendar days, at the same time of day. */
  moveQuitDate: (days: number) => void
  updateProfile: (
    patch: Partial<Pick<UserProfileV1, 'weeklySpend' | 'currency' | 'motivation' | 'riskWindow'>>,
  ) => void
  setMoneyGoal: (goal: MoneyGoal | null) => void
  /** Move the free window's start; only the Keychain anchor calls this. */
  setOnboardedAt: (iso: string) => void
  markStageCelebrated: (stageId: string) => void
  clearData: () => void
}

const EMPTY_PROFILE: UserProfileV1 = {
  hasCompletedOnboarding: false,
  quitDate: null,
  onboardedAt: null,
  programStartedAt: null,
  weeklySpend: 0,
  currency: 'USD',
  motivation: '',
  triggers: [],
  riskWindow: null,
  moneyGoal: null,
  celebratedStageIds: [],
}

/** Slip timestamps (ISO) from the logs store, oldest first. */
export function getSlipDates(): string[] {
  return useLogsStore
    .getState()
    .logs.filter((log) => log.entryType === 'relapse')
    .map((log) => log.timestamp)
    .reverse()
}

/** Start of the current run: the latest slip after the quit date, else the quit date. */
export function getRunStartDate(quitDate: string | null, slipDates: string[]): Date | null {
  if (!quitDate) return null
  const quitMs = new Date(quitDate).getTime()
  let start = quitMs
  for (const iso of slipDates) {
    const ms = new Date(iso).getTime()
    if (Number.isFinite(ms) && ms > start && ms <= Date.now()) start = ms
  }
  return new Date(start)
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      ...EMPTY_PROFILE,
      plans: {},

      completeOnboarding: (result) => {
        const now = new Date()
        const lastVape = result.lastVapeAt.getTime() > now.getTime() ? now : result.lastVapeAt
        // The free window starts at the first onboarding on this install, so a
        // data reset followed by a second onboarding does not restart it.
        const onboardedAt = useSettingsStore.getState().recordFirstOnboarding(now.toISOString())
        set({
          hasCompletedOnboarding: true,
          quitDate: lastVape.toISOString(),
          onboardedAt,
          // The daily steps do start over: day 1 is this onboarding.
          programStartedAt: now.toISOString(),
          weeklySpend: Math.max(0, result.weeklySpend),
          currency: result.currency,
          motivation: result.motivation.trim(),
          triggers: result.triggers,
          riskWindow: result.riskWindow,
          plans: sanitizePlans(result.plans),
          celebratedStageIds: [],
        })
        track(ANALYTICS_EVENTS.onboardingCompleted, {
          trigger_count: result.triggers.length,
          has_motivation: result.motivation.trim().length > 0,
          has_spend: result.weeklySpend > 0,
          backdated: now.getTime() - lastVape.getTime() > 60 * 60 * 1000,
          has_risk_window: Boolean(result.riskWindow),
          // How many, never which: triggers stay on the device.
          plan_count: Object.keys(sanitizePlans(result.plans)).length,
        })
      },

      recordSlip: (context) => {
        useLogsStore.getState().addLog('relapse', {
          trigger: context?.trigger,
          note: context?.note?.trim() || undefined,
        })
        // Stages are re-earned on the new run, so they can be celebrated again.
        set({ celebratedStageIds: [] })
        // The trigger stays on the device (privacy policy, section 1).
        track(ANALYTICS_EVENTS.relapseLogged, {
          has_trigger: Boolean(context?.trigger),
          has_journal: Boolean(context?.note && context.note.trim().length > 0),
        })
      },

      setQuitDate: (date) => {
        const clamped = date.getTime() > Date.now() ? new Date() : date
        set({ quitDate: clamped.toISOString(), celebratedStageIds: [] })
      },

      moveQuitDate: (days) => {
        const { quitDate, setQuitDate } = get()
        setQuitDate(shiftCalendarDays(quitDate ? new Date(quitDate) : new Date(), days))
      },

      updateProfile: (patch) => {
        const next = { ...patch }
        if (next.weeklySpend !== undefined) {
          next.weeklySpend = Math.min(MAX_WEEKLY_SPEND, Math.max(0, next.weeklySpend))
        }
        if (next.motivation !== undefined) next.motivation = next.motivation.trim()
        set(next)
      },

      setPlan: (trigger, tactic) => set({ plans: withPlan(get().plans, trigger, tactic) }),

      setOnboardedAt: (iso) => set({ onboardedAt: iso }),
      setMoneyGoal: (goal) => set({ moneyGoal: goal }),

      markStageCelebrated: (stageId) => {
        const ids = get().celebratedStageIds
        if (!ids.includes(stageId)) set({ celebratedStageIds: [...ids, stageId] })
      },

      clearData: () => set({ ...EMPTY_PROFILE, plans: {} }),
    }),
    {
      name: 'user-profile',
      version: 1,
      storage: createJSONStorage(() => asyncStorageAdapter),
      migrate: (persisted, version) => {
        if (version === 0) return migrateUserProfileV0(persisted) as unknown as UserState
        return persisted as UserState
      },
      // Plans arrived after v1 shipped: absent on older installs, and a stored
      // trigger or tactic could be renamed later, so keep only valid pairs.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UserState>
        return {
          ...current,
          ...p,
          // Added later too; until then the one start served both purposes.
          programStartedAt: p.programStartedAt ?? p.onboardedAt ?? null,
          plans: sanitizePlans(p.plans),
        }
      },
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        quitDate: state.quitDate,
        onboardedAt: state.onboardedAt,
        programStartedAt: state.programStartedAt,
        weeklySpend: state.weeklySpend,
        currency: state.currency,
        motivation: state.motivation,
        triggers: state.triggers,
        riskWindow: state.riskWindow,
        moneyGoal: state.moneyGoal,
        celebratedStageIds: state.celebratedStageIds,
        plans: state.plans,
      }),
    },
  ),
)
