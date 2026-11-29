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
import { type MoneyGoal, type UserProfileV1, migrateUserProfileV0 } from '@/utils/userMigration'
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
}

export interface SlipContext {
  trigger?: CravingTrigger
  note?: string
}

interface UserState extends UserProfileV1 {
  completeOnboarding: (result: OnboardingResult) => void
  recordSlip: (context?: SlipContext) => void
  setQuitDate: (date: Date) => void
  updateProfile: (
    patch: Partial<Pick<UserProfileV1, 'weeklySpend' | 'currency' | 'motivation' | 'riskWindow'>>,
  ) => void
  setMoneyGoal: (goal: MoneyGoal | null) => void
  markStageCelebrated: (stageId: string) => void
  clearData: () => void
}

const EMPTY_PROFILE: UserProfileV1 = {
  hasCompletedOnboarding: false,
  quitDate: null,
  onboardedAt: null,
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
          weeklySpend: Math.max(0, result.weeklySpend),
          currency: result.currency,
          motivation: result.motivation.trim(),
          triggers: result.triggers,
          riskWindow: result.riskWindow,
          celebratedStageIds: [],
        })
        track(ANALYTICS_EVENTS.onboardingCompleted, {
          trigger_count: result.triggers.length,
          has_motivation: result.motivation.trim().length > 0,
          has_spend: result.weeklySpend > 0,
          backdated: now.getTime() - lastVape.getTime() > 60 * 60 * 1000,
          risk_window: result.riskWindow?.label ?? null,
        })
      },

      recordSlip: (context) => {
        useLogsStore.getState().addLog('relapse', {
          trigger: context?.trigger,
          note: context?.note?.trim() || undefined,
        })
        // Stages are re-earned on the new run, so they can be celebrated again.
        set({ celebratedStageIds: [] })
        track(ANALYTICS_EVENTS.relapseLogged, {
          trigger: context?.trigger ?? null,
          has_journal: Boolean(context?.note && context.note.trim().length > 0),
        })
      },

      setQuitDate: (date) => {
        const clamped = date.getTime() > Date.now() ? new Date() : date
        set({ quitDate: clamped.toISOString(), celebratedStageIds: [] })
      },

      updateProfile: (patch) => {
        const next = { ...patch }
        if (next.weeklySpend !== undefined) next.weeklySpend = Math.max(0, next.weeklySpend)
        if (next.motivation !== undefined) next.motivation = next.motivation.trim()
        set(next)
      },

      setMoneyGoal: (goal) => set({ moneyGoal: goal }),

      markStageCelebrated: (stageId) => {
        const ids = get().celebratedStageIds
        if (!ids.includes(stageId)) set({ celebratedStageIds: [...ids, stageId] })
      },

      clearData: () => set({ ...EMPTY_PROFILE }),
    }),
    {
      name: 'user-profile',
      version: 1,
      storage: createJSONStorage(() => asyncStorageAdapter),
      migrate: (persisted, version) => {
        if (version === 0) return migrateUserProfileV0(persisted) as unknown as UserState
        return persisted as UserState
      },
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        quitDate: state.quitDate,
        onboardedAt: state.onboardedAt,
        weeklySpend: state.weeklySpend,
        currency: state.currency,
        motivation: state.motivation,
        triggers: state.triggers,
        riskWindow: state.riskWindow,
        moneyGoal: state.moneyGoal,
        celebratedStageIds: state.celebratedStageIds,
      }),
    },
  ),
)

/**
 * Users who onboarded before the free window existed have no
 * `firstOnboardedAt`. Without this, "Reset all data" and a second onboarding
 * would hand them a fresh 72 hours. Call once both stores have hydrated.
 */
export function backfillFirstOnboarding(): void {
  const onboardedAt = useUserStore.getState().onboardedAt
  if (onboardedAt) useSettingsStore.getState().recordFirstOnboarding(onboardedAt)
}
