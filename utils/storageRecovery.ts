/**
 * Saved data that could not be read at launch: try again without a relaunch.
 * Used by components/StorageGate.tsx ("Try again", and every foreground).
 */
import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { isUnreadable } from '@/utils/asyncStorageAdapter'

/** The stores the app must not run without. */
const NEEDED = [useUserStore, useLogsStore, useSettingsStore]

/** Profile, logs and settings have all loaded. */
export function allDataLoaded(): boolean {
  return NEEDED.every((store) => store.persist.hasHydrated())
}

/** Calls back whenever one of them has loaded. */
export function onDataLoaded(listener: () => void): () => void {
  const stops = NEEDED.map((store) => store.persist.onFinishHydration(listener))
  return () => stops.forEach((stop) => stop())
}

export async function retryFailedReads(): Promise<void> {
  await Promise.all([
    reload(useUserStore),
    reload(useOnboardingStore),
    reloadLogs(),
    reloadSettings(),
  ])
}

interface Persisted {
  persist: {
    getOptions: () => { name?: string }
    rehydrate: () => Promise<void> | void
    hasHydrated: () => boolean
  }
}

/** True when this store needed a new read and got one. */
async function reload(store: Persisted): Promise<boolean> {
  if (!isUnreadable(store.persist.getOptions().name ?? '')) return false
  await store.persist.rehydrate()
  return store.persist.hasHydrated()
}

/** The screen is covered while data is missing, but what was entered before that is kept. */
async function reloadLogs(): Promise<void> {
  const entered = useLogsStore.getState().logs
  if (!(await reload(useLogsStore)) || entered.length === 0) return
  const saved = useLogsStore.getState().logs
  const known = new Set(saved.map((log) => log.id))
  useLogsStore.setState({ logs: [...entered.filter((log) => !known.has(log.id)), ...saved] })
}

/** A no to analytics said meanwhile survives the load (settingsStore `merge`); save it. */
async function reloadSettings(): Promise<void> {
  if (!(await reload(useSettingsStore))) return
  const { analyticsConsent, setAnalyticsConsent } = useSettingsStore.getState()
  if (analyticsConsent === 'denied') setAnalyticsConsent('denied')
}
