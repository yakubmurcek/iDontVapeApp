export interface AppResetDependencies {
  clearUserData: () => void
  clearLogs: () => void
  resetSettings: () => void
  resetOnboarding: () => void
  /** Storage keys only the original app wrote (the daily scans). */
  removeLegacyStorage: () => Promise<void>
  cancelNotifications: () => Promise<void>
  /** Clear analytics identity so a wiped user isn't re-linked (GDPR erasure). */
  resetAnalytics: () => void
}

export async function performAppReset({
  clearUserData,
  clearLogs,
  resetSettings,
  resetOnboarding,
  removeLegacyStorage,
  cancelNotifications,
  resetAnalytics,
}: AppResetDependencies): Promise<void> {
  clearUserData()
  clearLogs()
  resetSettings()
  resetOnboarding()
  resetAnalytics()
  // A storage error must not leave reminders about wiped data scheduled.
  try {
    await removeLegacyStorage()
  } finally {
    await cancelNotifications()
  }
}
