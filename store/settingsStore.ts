/**
 * Settings Store - User preferences for notifications and app behavior
 */

import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import type { AnalyticsConsent } from '@/utils/consent'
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
   * Analytics consent. 'unset' until resolved on first run: outside the
   * EEA/UK we default to 'granted' (opt-out model); inside, it stays 'unset'
   * until the user answers the consent prompt (opt-in model). See
   * utils/analyticsBootstrap + utils/region.
   */
  analyticsConsent: AnalyticsConsent

  // Actions
  setNotificationsEnabled: (enabled: boolean) => void
  setDailyReminderTime: (time: string) => void
  setAnalyticsConsent: (consent: AnalyticsConsent) => void
  recordPaywallShown: () => void
  canShowPaywallToday: () => boolean
  resetSettings: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      notificationsEnabled: false,
      dailyReminderTime: '09:00',
      lastPaywallDate: null,
      analyticsConsent: 'unset',

      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setDailyReminderTime: (time) => set({ dailyReminderTime: time }),
      setAnalyticsConsent: (analyticsConsent) => set({ analyticsConsent }),

      recordPaywallShown: () => {
        set({ lastPaywallDate: localDateKey(new Date()) })
      },

      canShowPaywallToday: () => {
        const lastDate = get().lastPaywallDate
        if (!lastDate) return true
        return lastDate !== localDateKey(new Date())
      },

      resetSettings: () => {
        set({
          notificationsEnabled: false,
          dailyReminderTime: '09:00',
          lastPaywallDate: null,
          // Back to 'unset' so first-run consent resolution re-runs after a wipe.
          analyticsConsent: 'unset',
        })
      },
    }),
    {
      name: 'app-settings',
      storage: createJSONStorage(() => asyncStorageAdapter),
    },
  ),
)
