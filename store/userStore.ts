/**
 * User Store - Main state for user profile and recovery tracking
 */

import { OrganType, MILESTONES, isMilestoneAchieved } from '@/constants/milestones'
import { CravingTrigger } from '@/store/logsStore'
import { RiskWindow } from '@/store/onboardingStore'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import {
  calculateInitialDamage,
  calculateNeuralReset,
  calculateOrganRecovery,
  calculateOxygenEfficiency,
  calculateSystemIntegrity,
  calculateToxinClearance,
  formatTimeSinceQuit,
  getCurrentMilestoneProgress,
  MilestoneProgress,
} from '@/utils/recoveryCalculator'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { calculateMoneySaved } from '@/utils/money'
import { rescheduleAfterRelapse } from '@/utils/notifications'
import { initializeNotificationBootstrap } from '@/utils/notificationBootstrap'
import { useScanStore } from '@/store/scanStore'
import { useSettingsStore } from '@/store/settingsStore'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export interface OnboardingData {
  vapingDurationMonths: number
  nicotineStrength: number
  puffsPerDay: number
  /** Optional personalization — triggers, motivation, risk window. Each
   *  falls back to a benign default if the user skipped that screen. */
  triggers?: CravingTrigger[]
  motivation?: string
  riskWindow?: RiskWindow | null
}

/**
 * User-chosen goal for the money saved by not vaping. Makes the raw dollar
 * number on the dashboard concrete ("40% of a new bike") — converts better
 * than an abstract currency amount.
 */
export interface QuitFundGoal {
  label: string
  amountCents: number
}

/**
 * Optional context captured during the relapse compassion flow. Persisted on
 * the user (most-recent only) so follow-up UI can reference it; the full
 * history lives in logsStore as `relapse` entries with the same fields.
 */
export interface RelapseContext {
  trigger?: string
  journal?: string
}

interface UserState {
  // Profile data
  vapingDurationMonths: number
  nicotineStrength: number
  puffsPerDay: number
  quitDate: string | null // ISO string
  lastVapeDate: string | null // ISO string
  initialDamageScore: number
  hasCompletedOnboarding: boolean
  costPerPuff: number
  celebratedMilestoneIds: string[]
  quitFundGoal: QuitFundGoal | null
  lastRelapseContext: RelapseContext | null
  /**
   * Total number of milestone share attempts (not necessarily successful
   * delivery — the OS share sheet doesn't tell us which target was chosen).
   * This is the "share rate" metric called out as verification target #2 in
   * docs/POSITIONING_AND_MARKETING.md §10.
   */
  shareCount: number

  /**
   * Personalization captured during onboarding v2. Powers SOS context, the
   * future AI coach, and proactive notifications. Empty/null when the user
   * skipped those onboarding steps.
   */
  triggers: CravingTrigger[]
  motivation: string
  riskWindow: RiskWindow | null

  // Actions
  completeOnboarding: (data: OnboardingData) => void
  recordRelapse: (context?: RelapseContext) => void
  resetProgress: () => void
  clearData: () => void
  markMilestoneCelebrated: (milestoneId: string) => void
  setQuitFundGoal: (goal: QuitFundGoal | null) => void
  incrementShareCount: () => void

  // Computed (called as functions since Zustand doesn't have native getters)
  getRecoveryStartDate: () => Date
  getTimeSinceQuit: () => number
  getHoursSinceQuit: () => number
  getDaysSinceQuit: () => number
  getMoneySaved: () => number
  getFormattedTimeSinceQuit: () => string
  getSystemIntegrity: () => number
  getOrganRecovery: (organ: OrganType) => number
  getLungRecovery: () => number
  getHeartRecovery: () => number
  getCurrentMilestone: () => MilestoneProgress
  getOxygenEfficiency: () => number
  getToxinClearance: () => number
  getNeuralReset: () => number
  getNewlyAchievedMilestones: () => typeof MILESTONES
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      // Initial state
      vapingDurationMonths: 0,
      nicotineStrength: 20,
      puffsPerDay: 100,
      quitDate: null,
      lastVapeDate: null,
      initialDamageScore: 0.5,
      hasCompletedOnboarding: false,
      costPerPuff: 0.02, // Default ~$0.02 per puff
      celebratedMilestoneIds: [],
      quitFundGoal: null,
      lastRelapseContext: null,
      shareCount: 0,
      triggers: [],
      motivation: '',
      riskWindow: null,

      // Actions
      completeOnboarding: (data: OnboardingData) => {
        const damageScore = calculateInitialDamage(
          data.vapingDurationMonths,
          data.nicotineStrength,
          data.puffsPerDay,
        )

        const quitDate = new Date()
        const triggers = data.triggers ?? []
        const motivation = data.motivation ?? ''
        const riskWindow = data.riskWindow ?? null

        set({
          vapingDurationMonths: data.vapingDurationMonths,
          nicotineStrength: data.nicotineStrength,
          puffsPerDay: data.puffsPerDay,
          quitDate: quitDate.toISOString(),
          lastVapeDate: null,
          initialDamageScore: damageScore,
          hasCompletedOnboarding: true,
          celebratedMilestoneIds: [],
          triggers,
          motivation,
          riskWindow,
        })

        // Derived signals only: the raw onboarding inputs (duration, strength,
        // puffs) stay on-device per PRIVACY_POLICY.md section 1. Consent does
        // not change this, since non-EEA users are auto-granted.
        track(ANALYTICS_EVENTS.onboardingCompleted, {
          initial_damage_score: damageScore,
          trigger_count: triggers.length,
          has_motivation: motivation.length > 0,
          risk_window: riskWindow?.label ?? null,
        })

        // Defer scheduling to bootstrap so it honors the user's notification setting
        // and requests permissions first. No-op when notifications are disabled.
        // Bootstrap also schedules the risk-window nudge when riskWindow is
        // non-null, so onboarding-time and app-restart paths stay consistent.
        const settings = useSettingsStore.getState()
        initializeNotificationBootstrap({
          notificationsEnabled: settings.notificationsEnabled,
          dailyReminderTime: settings.dailyReminderTime,
          quitDate,
          riskWindow,
        }).catch(() => {})
      },

      recordRelapse: (context) => {
        const now = new Date()
        set({
          lastVapeDate: now.toISOString(),
          celebratedMilestoneIds: [],
          lastRelapseContext: context ?? null,
        })

        track(ANALYTICS_EVENTS.relapseLogged, {
          trigger: context?.trigger ?? null,
          has_journal: Boolean(context?.journal && context.journal.length > 0),
        })

        // The next scan anchors a new baseline against the reset recovery clock.
        // Without this, the first post-relapse scan would be blocked (same local
        // date as pre-relapse scan) and deltas would be stale.
        useScanStore.getState().resetScans()

        // Only reschedule if the user has notifications on. Pass the stored
        // reminder time and current risk window so the reset doesn't drop them.
        if (useSettingsStore.getState().notificationsEnabled) {
          rescheduleAfterRelapse(now, {
            reminderTime: useSettingsStore.getState().dailyReminderTime,
            riskWindow: get().riskWindow,
          }).catch(() => {})
        }
      },

      resetProgress: () => {
        const now = new Date()
        set({
          quitDate: now.toISOString(),
          lastVapeDate: null,
          celebratedMilestoneIds: [],
        })

        useScanStore.getState().resetScans()

        if (useSettingsStore.getState().notificationsEnabled) {
          rescheduleAfterRelapse(now, {
            reminderTime: useSettingsStore.getState().dailyReminderTime,
            riskWindow: get().riskWindow,
          }).catch(() => {})
        }
      },

      clearData: () => {
        set({
          vapingDurationMonths: 0,
          nicotineStrength: 20,
          puffsPerDay: 100,
          quitDate: null,
          lastVapeDate: null,
          initialDamageScore: 0.5,
          hasCompletedOnboarding: false,
          costPerPuff: 0.02,
          celebratedMilestoneIds: [],
          quitFundGoal: null,
          lastRelapseContext: null,
          shareCount: 0,
          triggers: [],
          motivation: '',
          riskWindow: null,
        })
      },

      markMilestoneCelebrated: (milestoneId: string) => {
        const state = get()
        if (!state.celebratedMilestoneIds.includes(milestoneId)) {
          set({ celebratedMilestoneIds: [...state.celebratedMilestoneIds, milestoneId] })
        }
      },

      setQuitFundGoal: (goal) => {
        set({ quitFundGoal: goal })
      },

      incrementShareCount: () => {
        set((state) => ({ shareCount: state.shareCount + 1 }))
      },

      // Computed
      getRecoveryStartDate: () => {
        const state = get()
        const dateStr = state.lastVapeDate ?? state.quitDate
        return dateStr ? new Date(dateStr) : new Date()
      },

      getTimeSinceQuit: () => {
        const recoveryStart = get().getRecoveryStartDate()
        const ms = Date.now() - recoveryStart.getTime()
        return isNaN(ms) || ms < 0 ? 0 : ms
      },

      getHoursSinceQuit: () => {
        return get().getTimeSinceQuit() / (1000 * 60 * 60)
      },

      getDaysSinceQuit: () => {
        return Math.floor(get().getTimeSinceQuit() / (1000 * 60 * 60 * 24))
      },

      getMoneySaved: () => {
        const state = get()
        return calculateMoneySaved(state.getTimeSinceQuit(), state.puffsPerDay, state.costPerPuff)
      },

      getFormattedTimeSinceQuit: () => {
        return formatTimeSinceQuit(get().getTimeSinceQuit())
      },

      getSystemIntegrity: () => {
        const state = get()
        return calculateSystemIntegrity(state.initialDamageScore, state.getHoursSinceQuit())
      },

      getOrganRecovery: (organ: OrganType) => {
        const state = get()
        return calculateOrganRecovery(organ, state.initialDamageScore, state.getHoursSinceQuit())
      },

      getLungRecovery: () => {
        return get().getOrganRecovery('lungs')
      },

      getHeartRecovery: () => {
        return get().getOrganRecovery('heart')
      },

      getCurrentMilestone: () => {
        return getCurrentMilestoneProgress(get().getHoursSinceQuit())
      },

      getOxygenEfficiency: () => {
        return calculateOxygenEfficiency(get().getHoursSinceQuit())
      },

      getToxinClearance: () => {
        return calculateToxinClearance(get().getHoursSinceQuit())
      },

      getNeuralReset: () => {
        return calculateNeuralReset(get().getHoursSinceQuit())
      },

      getNewlyAchievedMilestones: () => {
        const state = get()
        const hours = state.getHoursSinceQuit()
        return MILESTONES.filter(
          (m) => isMilestoneAchieved(m, hours) && !state.celebratedMilestoneIds.includes(m.id),
        ).sort((a, b) => a.hoursRequired - b.hoursRequired)
      },
    }),
    {
      name: 'user-profile',
      storage: createJSONStorage(() => asyncStorageAdapter),
    },
  ),
)
