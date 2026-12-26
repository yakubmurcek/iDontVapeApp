import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useSosStore } from '@/store/sosStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, flush, reset as resetAnalytics, track } from '@/utils/analytics'
import { performAppReset } from '@/utils/appResetCore'
import { asyncStorageAdapter } from '@/utils/asyncStorageAdapter'
import { clearCrashReportingContext } from '@/utils/crashReporting'
import { syncNotifications } from '@/utils/notificationSync'
import AsyncStorage from '@react-native-async-storage/async-storage'

export { performAppReset } from '@/utils/appResetCore'
export type { AppResetDependencies } from '@/utils/appResetCore'

/** Written by the original app; nothing reads them any more. */
const LEGACY_STORAGE_KEYS = ['daily-scans']

export async function resetAppData(): Promise<void> {
  // Record the explicit "wipe everything" churn signal under the current
  // identity. Queued events keep the identity they were captured with and
  // survive reset(), so the wipe never waits for the network (offline, the
  // flush retries for up to a minute while the data would still be here).
  track(ANALYTICS_EVENTS.appDataReset, {})
  void flush()

  // Delete the stored copies first: the clears below then write empty profiles,
  // also for a store whose data could not be read at launch.
  await Promise.all(
    [useUserStore, useLogsStore, useOnboardingStore].map((store) =>
      asyncStorageAdapter.removeItem(store.persist.getOptions().name as string),
    ),
  )

  await performAppReset({
    clearUserData: useUserStore.getState().clearData,
    clearLogs: useLogsStore.getState().clearLogs,
    resetSettings: useSettingsStore.getState().resetSettings,
    resetOnboarding: useOnboardingStore.getState().reset,
    removeLegacyStorage: () => AsyncStorage.multiRemove(LEGACY_STORAGE_KEYS),
    // Through the sync queue, after settings are reset (notifications off),
    // so a sync already in flight cannot re-schedule after the cancel.
    cancelNotifications: syncNotifications,
    resetAnalytics,
  }).finally(() => {
    useSosStore.getState().end()
    // A wiped user starts onboarding again; the gate must re-check rather than
    // keep a free-window unlock. (The free days themselves do not restart.)
    usePaywallGateStore.getState().relock()
    clearCrashReportingContext()
  })
}
