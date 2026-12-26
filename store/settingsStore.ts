/**
 * Settings Store: reminders, analytics consent, one-shot flags.
 */

import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import type { AnalyticsConsent } from '@/utils/consent'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type { AnalyticsConsent }

export const DEFAULT_REMINDER_TIME = '20:00'

interface SettingsState {
  notificationsEnabled: boolean
  /** HH:MM, local time, for the daily check-in reminder. */
  dailyReminderTime: string
  /**
   * Whether the app has already asked for notification permission (after the
   * first check-in). The ask is shown once; Settings is the way back.
   */
  notificationsAsked: boolean
  /**
   * Analytics consent. 'unset' (off) until the user answers the prompt, in
   * every region. See utils/analyticsBootstrap.
   */
  analyticsConsent: AnalyticsConsent
  /** One-shot guard so `app_installed` fires once per install. */
  installTracked: boolean
  /**
   * When this iPhone first finished onboarding. Survives "Reset all data" on
   * purpose, so wiping the app does not restart the 72 hour free window, and
   * is mirrored to the Keychain (utils/freeWindowAnchor.ts) so deleting and
   * reinstalling does not either. Not personal data: a single timestamp.
   */
  firstOnboardedAt: string | null

  setNotificationsEnabled: (enabled: boolean) => void
  setDailyReminderTime: (time: string) => void
  markNotificationsAsked: () => void
  setAnalyticsConsent: (consent: AnalyticsConsent) => void
  setInstallTracked: () => void
  /** Sets it once; later calls keep the first value. */
  recordFirstOnboarding: (iso: string) => string
  /** Overwrite, for the Keychain anchor only. */
  setFirstOnboardedAt: (iso: string) => void
  resetSettings: () => void
}

const DEFAULTS = {
  notificationsEnabled: false,
  dailyReminderTime: DEFAULT_REMINDER_TIME,
  notificationsAsked: false,
  analyticsConsent: 'unset' as AnalyticsConsent,
  installTracked: false,
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setDailyReminderTime: (time) => set({ dailyReminderTime: time }),
      markNotificationsAsked: () => set({ notificationsAsked: true }),
      setAnalyticsConsent: (analyticsConsent) => set({ analyticsConsent }),
      setInstallTracked: () => set({ installTracked: true }),
      firstOnboardedAt: null,
      recordFirstOnboarding: (iso) => {
        const existing = get().firstOnboardedAt
        if (existing) return existing
        set({ firstOnboardedAt: iso })
        return iso
      },
      setFirstOnboardedAt: (iso) => set({ firstOnboardedAt: iso }),
      // A wipe resets the analytics identity too, so a yes and the install event
      // run again as for a fresh user. A no stays a no: deleting your data must
      // never turn the sharing back on. `firstOnboardedAt` stays.
      resetSettings: () =>
        set((s) => ({
          ...DEFAULTS,
          analyticsConsent: s.analyticsConsent === 'denied' ? 'denied' : 'unset',
        })),
    }),
    {
      name: 'app-settings',
      version: 1,
      storage: createJSONStorage(() => asyncStorageAdapter),
      // v0 also held paywall cooldowns for the retired secondary placements.
      // Someone who already turned notifications on was effectively asked.
      migrate: (persisted) => {
        const old = (persisted ?? {}) as Partial<SettingsState>
        return {
          ...DEFAULTS,
          notificationsEnabled: Boolean(old.notificationsEnabled),
          dailyReminderTime: old.dailyReminderTime ?? DEFAULTS.dailyReminderTime,
          notificationsAsked: Boolean(old.notificationsEnabled),
          analyticsConsent: old.analyticsConsent ?? 'unset',
          installTracked: Boolean(old.installTracked),
          firstOnboardedAt: null,
        } as SettingsState
      },
      // A no said before the saved settings could be read beats a stored yes.
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as Partial<SettingsState> | undefined),
        ...(current.analyticsConsent === 'denied' ? { analyticsConsent: 'denied' as const } : {}),
      }),
      partialize: (s) => ({
        notificationsEnabled: s.notificationsEnabled,
        dailyReminderTime: s.dailyReminderTime,
        notificationsAsked: s.notificationsAsked,
        analyticsConsent: s.analyticsConsent,
        installTracked: s.installTracked,
        firstOnboardedAt: s.firstOnboardedAt,
      }),
    },
  ),
)
