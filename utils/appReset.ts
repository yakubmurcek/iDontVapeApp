import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useScanStore } from '@/store/scanStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, flush, reset as resetAnalytics, track } from '@/utils/analytics'
import { performAppReset } from '@/utils/appResetCore'
import { clearCrashReportingContext } from '@/utils/crashReporting'
import { cancelAllNotifications } from '@/utils/notifications'

export { performAppReset } from '@/utils/appResetCore'
export type { AppResetDependencies } from '@/utils/appResetCore'

export async function resetAppData(): Promise<void> {
  // Record the explicit "wipe everything" churn signal under the current
  // identity and flush it before reset() clears that identity.
  track(ANALYTICS_EVENTS.appDataReset, {})
  await flush()

  await performAppReset({
    clearUserData: useUserStore.getState().clearData,
    clearLogs: useLogsStore.getState().clearLogs,
    clearScans: useScanStore.getState().resetScans,
    resetSettings: useSettingsStore.getState().resetSettings,
    resetOnboarding: useOnboardingStore.getState().reset,
    cancelNotifications: cancelAllNotifications,
    resetAnalytics,
  })
  // Parity with PostHog reset(): wipe any user context the Sentry scope
  // accumulated during this session.
  clearCrashReportingContext()
}
