import type { CravingTrigger, Tactic } from '@/store/logsStore'
import { type Plans, withPlan } from '@/utils/plans'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import { MAX_WEEKLY_SPEND } from '@/utils/quit'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * High-risk window: a daily time bucket when cravings usually hit. A nudge is
 * scheduled ~30 minutes before it starts (floored at 6am).
 *
 * `start` and `end` are 24-hour clock hours. Late-night wraps midnight.
 */
export type RiskWindow = {
  start: number
  end: number
  label: string
}

export const RISK_WINDOWS: RiskWindow[] = [
  { start: 5, end: 11, label: 'Morning' },
  { start: 11, end: 14, label: 'Midday' },
  { start: 14, end: 18, label: 'Afternoon' },
  { start: 18, end: 22, label: 'Evening' },
  { start: 22, end: 5, label: 'Late-night' },
]

export const ONBOARDING_MOTIVATION_MAX_LENGTH = 280

/**
 * Order of the onboarding steps after Welcome: five questions, then "Commit
 * to today" with the reminder ask (docs/PLAYBOOK_APPLIED.md §2, F15, F11).
 */
export const ONBOARDING_STEPS = ['last-vape', 'spend', 'why', 'triggers', 'when', 'commit'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

/**
 * What the user has answered so far. Persisted so a mid-flow app kill keeps
 * their answers; cleared by `reset()` once onboarding completes.
 */
interface OnboardingDraft {
  /** 0 = just now. */
  lastVapeDaysAgo: number
  /**
   * The exact day picked in the calendar (ISO); wins over `lastVapeDaysAgo`. A
   * date, not a count, so finishing onboarding tomorrow keeps the same day.
   */
  lastVapeOn: string | null
  /**
   * When they last left that step with "Continue" (ISO): what "Yesterday" is
   * counted from, so finishing after midnight cannot move it a day.
   */
  lastVapeAnsweredAt: string | null
  /** Per week, in `currency`. null = not answered yet. */
  weeklySpend: number | null
  currency: string | null
  motivation: string
  triggers: CravingTrigger[]
  /** If-then plans for the top triggers (utils/plans.ts). */
  plans: Plans
  riskWindow: RiskWindow | null
}

interface OnboardingState extends OnboardingDraft {
  setLastVapeDaysAgo: (days: number) => void
  setLastVapeOn: (day: Date) => void
  confirmLastVape: () => void
  setWeeklySpend: (amount: number | null) => void
  setCurrency: (currency: string) => void
  setMotivation: (motivation: string) => void
  setTriggers: (triggers: CravingTrigger[]) => void
  setPlan: (trigger: CravingTrigger, tactic: Tactic | null) => void
  setRiskWindow: (window: RiskWindow | null) => void
  reset: () => void
}

const EMPTY_DRAFT: OnboardingDraft = {
  lastVapeDaysAgo: 0,
  lastVapeOn: null,
  lastVapeAnsweredAt: null,
  weeklySpend: null,
  currency: null,
  motivation: '',
  triggers: [],
  plans: {},
  riskWindow: null,
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      ...EMPTY_DRAFT,
      setLastVapeDaysAgo: (days) =>
        set({ lastVapeDaysAgo: Math.max(0, Math.min(3650, Math.round(days))), lastVapeOn: null }),
      setLastVapeOn: (day) => set({ lastVapeOn: day.toISOString() }),
      confirmLastVape: () => set({ lastVapeAnsweredAt: new Date().toISOString() }),
      setWeeklySpend: (amount) =>
        set({
          weeklySpend: amount === null ? null : Math.max(0, Math.min(MAX_WEEKLY_SPEND, amount)),
        }),
      setCurrency: (currency) => set({ currency }),
      setMotivation: (motivation) =>
        set({ motivation: motivation.slice(0, ONBOARDING_MOTIVATION_MAX_LENGTH) }),
      setTriggers: (triggers) => set({ triggers }),
      setPlan: (trigger, tactic) => set({ plans: withPlan(get().plans, trigger, tactic) }),
      setRiskWindow: (riskWindow) => set({ riskWindow }),
      reset: () => set({ ...EMPTY_DRAFT }),
    }),
    {
      name: 'onboarding-draft',
      version: 1,
      storage: createJSONStorage(() => asyncStorageAdapter),
      // A half-finished draft from the old flow (puffs, nicotine) has nothing
      // the new questions can use, so start over.
      migrate: () => ({ ...EMPTY_DRAFT }) as OnboardingState,
      partialize: (s) => ({
        lastVapeDaysAgo: s.lastVapeDaysAgo,
        lastVapeOn: s.lastVapeOn,
        lastVapeAnsweredAt: s.lastVapeAnsweredAt,
        weeklySpend: s.weeklySpend,
        currency: s.currency,
        motivation: s.motivation,
        triggers: s.triggers,
        plans: s.plans,
        riskWindow: s.riskWindow,
      }),
    },
  ),
)
