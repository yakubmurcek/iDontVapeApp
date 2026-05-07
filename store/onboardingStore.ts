import { CravingTrigger } from '@/store/logsStore'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * High-risk window — a daily time bucket when the user is most likely to
 * slip. We schedule a nudge ~30 minutes before this starts (floored at 6am
 * for the morning bucket so we don't notify in the dead of night).
 *
 * `start` and `end` are 24-hour clock hours. The Late-night bucket wraps
 * midnight (start=22, end=5); consumers handling display should normalize.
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

const MAX_MOTIVATION_LENGTH = 280

interface OnboardingState {
  vapingDurationMonths: number
  nicotineStrength: number
  puffsPerDay: number

  /**
   * Personalization captured in the post-puffs screens. All optional — a
   * user who skips them gets defaults: empty triggers list, empty motivation,
   * null risk window. The downstream AI coach + SOS interventions degrade
   * gracefully when these are empty.
   */
  triggers: CravingTrigger[]
  motivation: string
  riskWindow: RiskWindow | null

  setVapingDurationMonths: (months: number) => void
  setNicotineStrength: (strength: number) => void
  setPuffsPerDay: (puffs: number) => void
  setTriggers: (triggers: CravingTrigger[]) => void
  setMotivation: (motivation: string) => void
  setRiskWindow: (window: RiskWindow | null) => void
  reset: () => void
}

// Persist this store so a mid-flow app kill (after duration/nicotine but before
// calibration) doesn't wipe the user's selections. Cleared when onboarding
// finishes via `reset()`, called from completeOnboarding in userStore.
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      vapingDurationMonths: 12, // Default value
      nicotineStrength: 20, // Default value
      puffsPerDay: 100, // Default value
      triggers: [],
      motivation: '',
      riskWindow: null,

      setVapingDurationMonths: (months) => set({ vapingDurationMonths: months }),
      setNicotineStrength: (strength) => set({ nicotineStrength: strength }),
      setPuffsPerDay: (puffs) => set({ puffsPerDay: puffs }),
      setTriggers: (triggers) => set({ triggers }),
      setMotivation: (motivation) =>
        set({ motivation: motivation.slice(0, MAX_MOTIVATION_LENGTH) }),
      setRiskWindow: (riskWindow) => set({ riskWindow }),

      reset: () =>
        set({
          vapingDurationMonths: 12,
          nicotineStrength: 20,
          puffsPerDay: 100,
          triggers: [],
          motivation: '',
          riskWindow: null,
        }),
    }),
    {
      name: 'onboarding-draft',
      storage: createJSONStorage(() => asyncStorageAdapter),
    },
  ),
)

export const ONBOARDING_MOTIVATION_MAX_LENGTH = MAX_MOTIVATION_LENGTH
