import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useSosStore } from '@/store/sosStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, flush, reset as resetAnalytics, track } from '@/utils/analytics'
import { performAppReset } from '@/utils/appResetCore'
import { backupKey, removeStored, writeSettled } from '@/utils/asyncStorageAdapter'
import { clearCrashReportingContext } from '@/utils/crashReporting'
import { syncNotifications } from '@/utils/notificationSync'
import { NOTIFICATION_KEYS } from '@/utils/notificationKeys'

export { performAppReset } from '@/utils/appResetCore'
export type { AppResetDependencies } from '@/utils/appResetCore'

/** Written by the original app; nothing reads them any more. */
const LEGACY_STORAGE_KEYS = ['daily-scans']

const keyOf = (store: { persist: { getOptions: () => { name?: string } } }) =>
  store.persist.getOptions().name as string

/** Rejects when something could not be deleted, so the screen never claims it was. */
export async function resetAppData(): Promise<void> {
  // Record the explicit "wipe everything" churn signal under the current
  // identity. Queued events keep the identity they were captured with and
  // survive reset(), so the wipe never waits for the network (offline, the
  // flush retries for up to a minute while the data would still be here).
  track(ANALYTICS_EVENTS.appDataReset, {})
  void flush()

  // Delete the stored copies first: if storage refuses, everything is still
  // there and the user can try again. The clears below then write empty profiles.
  await removeStored([
    ...[useUserStore, useLogsStore, useOnboardingStore].map(keyOf),
    ...[useUserStore, useLogsStore, useOnboardingStore, useSettingsStore].map((store) =>
      backupKey(keyOf(store)),
    ),
    ...LEGACY_STORAGE_KEYS,
  ])

  await performAppReset({
    clearUserData: useUserStore.getState().clearData,
    clearLogs: useLogsStore.getState().clearLogs,
    resetSettings: useSettingsStore.getState().resetSettings,
    resetOnboarding: useOnboardingStore.getState().reset,
    // Settings are overwritten, not removed: they keep the free days' start.
    finishStorage: () => writeSettled(keyOf(useSettingsStore)),
    // Through the sync queue, after settings are reset (notifications off),
    // so a sync already in flight cannot re-schedule after the cancel.
    cancelNotifications: async () => {
      await syncNotifications()
      // Last, because that sync may still have written it.
      await removeStored(Object.values(NOTIFICATION_KEYS))
    },
    resetAnalytics,
  }).finally(() => {
    useSosStore.getState().end()
    // A wiped user starts onboarding again; the gate must re-check rather than
    // keep a free-window unlock. (The free days themselves do not restart.)
    usePaywallGateStore.getState().relock()
    clearCrashReportingContext()
  })
}
