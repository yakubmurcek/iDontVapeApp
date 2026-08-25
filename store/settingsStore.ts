/**
 * Settings Store - User preferences for notifications and app behavior
 */

import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import type { AnalyticsConsent } from '@/utils/consent'
import { hasWeeklyPaywallCooldownElapsed } from '@/utils/paywallGate'
import { localDateKey } from '@/utils/streak'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Re-exported for convenience so callers can import the type from the store.
export type { AnalyticsConsent }

interface SettingsState {
  notificationsEnabled: boolean
  dailyReminderTime: string // HH:MM format, default "09:00"
  lastPaywallDate: string | null // ISO date string (date only)
  /**
   * Epoch ms of the last vulnerable-moment paywall (`relapseCycle` /
   * `resistMilestone`). Kept separate from `lastPaywallDate` on purpose: those
   * two get a rolling-week cap shared between them (see
   * utils/paywallGate.hasWeeklyPaywallCooldownElapsed for why), while every
   * other placement keeps spending the per-day budget above.
   */
  weeklyPaywallShownAtMs: number | null
  /**
   * Analytics consent. 'unset' until resolved on first run: outside the
   * EEA/UK we default to 'granted' (opt-out model); inside, it stays 'unset'
   * until the user answers the consent prompt (opt-in model). See
   * utils/analyticsBootstrap + utils/region.
   */
  analyticsConsent: AnalyticsConsent
  /**
   * One-shot guard: has the `app_installed` analytics event fired for this
   * install yet? Superwall's native `appInstall` fires before consent is
   * resolved (so it would be dropped by the gate), so we emit our own
   * `app_installed` the first time analytics is allowed to run and latch it
   * here. See utils/analyticsBootstrap.trackInstallOnce.
   */
  installTracked: boolean

  // Actions
  setNotificationsEnabled: (enabled: boolean) => void
  setDailyReminderTime: (time: string) => void
  setAnalyticsConsent: (consent: AnalyticsConsent) => void
  setInstallTracked: () => void
  recordPaywallShown: () => void
  canShowPaywallToday: () => boolean
  recordPaywallShownThisWeek: () => void
  canShowPaywallThisWeek: () => boolean
  resetSettings: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      notificationsEnabled: false,
      dailyReminderTime: '09:00',
      lastPaywallDate: null,
      weeklyPaywallShownAtMs: null,
      analyticsConsent: 'unset',
      installTracked: false,

      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setDailyReminderTime: (time) => set({ dailyReminderTime: time }),
      setAnalyticsConsent: (analyticsConsent) => set({ analyticsConsent }),
      setInstallTracked: () => set({ installTracked: true }),

      recordPaywallShown: () => {
        set({ lastPaywallDate: localDateKey(new Date()) })
      },

      canShowPaywallToday: () => {
        const lastDate = get().lastPaywallDate
        if (!lastDate) return true
        return lastDate !== localDateKey(new Date())
      },

      recordPaywallShownThisWeek: () => {
        set({ weeklyPaywallShownAtMs: Date.now() })
      },

      canShowPaywallThisWeek: () => {
        return hasWeeklyPaywallCooldownElapsed(get().weeklyPaywallShownAtMs)
      },

      resetSettings: () => {
        set({
          notificationsEnabled: false,
          dailyReminderTime: '09:00',
          lastPaywallDate: null,
          // A wipe must also reopen the weekly cap, or a re-onboarded user who
          // saw the relapse/SOS wall just before wiping would stay throttled.
          weeklyPaywallShownAtMs: null,
          // Back to 'unset' so first-run consent resolution re-runs after a wipe.
          analyticsConsent: 'unset',
          // A data wipe resets the PostHog identity (new distinct_id), so the
          // re-consented session should re-emit app_installed as a fresh user.
          installTracked: false,
        })
      },
    }),
    {
      name: 'app-settings',
      storage: createJSONStorage(() => asyncStorageAdapter),
    },
  ),
)
