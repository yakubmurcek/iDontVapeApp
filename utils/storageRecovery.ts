/**
 * Saved data that could not be read at launch: try again without a relaunch.
 * Used by components/StorageGate.tsx ("Try again", and every foreground; "Start
 * fresh" when what was read is damaged).
 */
import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import {
  damagedKeys,
  damagedText,
  hasUnreadableData,
  isUnreadable,
  onUnreadableDataChange,
  setAsideDamaged,
} from '@/utils/asyncStorageAdapter'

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

/**
 * May screens open? Not while the cover is up either: a sheet or an alert is
 * drawn by iOS above everything in the root view, the cover included.
 */
export function dataReady(): boolean {
  return allDataLoaded() && !hasUnreadableData()
}

export function onDataReadyChange(listener: () => void): () => void {
  const stops = [onDataLoaded(listener), onUnreadableDataChange(listener)]
  return () => stops.forEach((stop) => stop())
}

/**
 * Start without the damaged data, keeping a copy of its text; what could be
 * read stays. Rejects, with nothing changed, when no copy could be made.
 */
export async function startFresh(): Promise<void> {
  for (const name of damagedKeys()) {
    const store = [...NEEDED, useOnboardingStore].find((s) => s.persist.getOptions().name === name)
    const text = damagedText(name) ?? ''
    await setAsideDamaged(name)
    // The answer about analytics may be lost with the settings: then it is a no.
    if (name === useSettingsStore.persist.getOptions().name) {
      if (!/"analyticsConsent":"(granted|unset)"/.test(text)) {
        useSettingsStore.getState().setAnalyticsConsent('denied')
      }
    }
    await store?.persist.rehydrate()
  }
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
