/**
 * The free window's start, kept in the iOS Keychain as well as AsyncStorage.
 *
 * AsyncStorage goes away when the app is deleted, so on its own every
 * reinstall handed out another 72 free hours. Keychain items stay on the
 * iPhone after a delete and come back on reinstall, so the earliest start
 * this phone has ever seen wins. (Android Keystore is wiped on uninstall;
 * the app is iOS only.)
 *
 * Run after both persisted stores have hydrated, and again after onboarding
 * finishes so a first start reaches the Keychain.
 */
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { earliestIso } from '@/utils/quit'
import * as SecureStore from 'expo-secure-store'

const KEY = 'freeWindowStart'
// Readable after the first unlock, so a launch from a notification works too.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
}

let running: Promise<void> | null = null

export function syncFreeWindowAnchor(): Promise<void> {
  running = (running ?? Promise.resolve()).then(applyAnchor).catch((error) => {
    if (__DEV__) console.warn('[freeWindow] keychain anchor failed:', error)
  })
  return running
}

async function applyAnchor(): Promise<void> {
  let stored: string | null = null
  let readFailed = false
  try {
    stored = await SecureStore.getItemAsync(KEY, OPTIONS)
  } catch {
    // Keychain unavailable (e.g. a background launch before the first
    // unlock): AsyncStorage alone still covers "Reset all data".
    readFailed = true
  }

  const settings = useSettingsStore.getState()
  const user = useUserStore.getState()
  const anchor = earliestIso(stored, settings.firstOnboardedAt, user.onboardedAt)
  if (!anchor) return

  if (settings.firstOnboardedAt !== anchor) settings.setFirstOnboardedAt(anchor)
  if (user.hasCompletedOnboarding && user.onboardedAt !== anchor) user.setOnboardedAt(anchor)
  // Never write after a failed read: that could replace an older start the
  // Keychain still holds with this install's newer one.
  if (!readFailed && stored !== anchor) await SecureStore.setItemAsync(KEY, anchor, OPTIONS)
}
