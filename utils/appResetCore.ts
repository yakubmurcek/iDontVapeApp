export interface AppResetDependencies {
  clearUserData: () => void
  clearLogs: () => void
  clearScans: () => void
  resetSettings: () => void
  resetOnboarding: () => void
  cancelNotifications: () => Promise<void>
  /** Clear analytics identity so a wiped user isn't re-linked (GDPR erasure). */
  resetAnalytics: () => void
}

export async function performAppReset({
  clearUserData,
  clearLogs,
  clearScans,
  resetSettings,
  resetOnboarding,
  cancelNotifications,
  resetAnalytics,
}: AppResetDependencies): Promise<void> {
  clearUserData()
  clearLogs()
  clearScans()
  resetSettings()
  resetOnboarding()
  resetAnalytics()
  await cancelNotifications()
}
