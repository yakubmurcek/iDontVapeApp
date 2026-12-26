export interface AppResetDependencies {
  clearUserData: () => void
  clearLogs: () => void
  resetSettings: () => void
  resetOnboarding: () => void
  /** The last storage work; may fail, and the reminders are cancelled anyway. */
  finishStorage: () => Promise<void>
  cancelNotifications: () => Promise<void>
  /** Clear analytics identity so a wiped user isn't re-linked (GDPR erasure). */
  resetAnalytics: () => void
}

export async function performAppReset({
  clearUserData,
  clearLogs,
  resetSettings,
  resetOnboarding,
  finishStorage,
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
    await finishStorage()
  } finally {
    await cancelNotifications()
  }
}
