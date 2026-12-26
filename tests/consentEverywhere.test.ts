import { shouldPromptForConsent } from '../utils/consent'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A phone set to the US, where analytics used to start without asking.
const calls = vi.hoisted(() => ({ consent: [] as boolean[], tracked: [] as string[], sentry: 0 }))
const disk = vi.hoisted(() => new Map<string, string>())
vi.mock('expo-localization', () => ({ getLocales: () => [{ regionCode: 'US' }] }))
vi.mock('expo-crypto', () => ({ randomUUID: () => 'id' }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => disk.get(key) ?? null,
    setItem: async (key: string, value: string) => void disk.set(key, value),
    removeItem: async (key: string) => void disk.delete(key),
  },
}))
vi.mock('@/utils/crashReporting', () => ({
  initSentry: () => void calls.sentry++,
  setCrashReportingConsent: () => {},
}))
vi.mock('@/utils/analytics', () => ({
  ANALYTICS_EVENTS: { appInstalled: 'app_installed', analyticsOptedIn: 'analytics_opted_in' },
  register: () => {},
  unregister: () => {},
  setAnalyticsConsent: (granted: boolean) => void calls.consent.push(granted),
  track: (event: string) => void calls.tracked.push(event),
}))

const { initAnalytics } = await import('../utils/analyticsBootstrap')
const { useSettingsStore } = await import('../store/settingsStore')

describe('analytics on a US phone', () => {
  let stop: () => void
  beforeEach(async () => {
    await vi.waitFor(() => expect(useSettingsStore.persist.hasHydrated()).toBe(true))
    calls.consent.length = 0
    calls.tracked.length = 0
    calls.sentry = 0
    useSettingsStore.setState({ analyticsConsent: 'unset', installTracked: false })
    stop = initAnalytics()
  })
  afterEach(() => stop())

  it('stays off, and crash reporting too, until there is an answer', () => {
    expect(useSettingsStore.getState().analyticsConsent).toBe('unset')
    expect(calls).toEqual({ consent: [false], tracked: [], sentry: 0 })
  })

  it('starts after a yes', () => {
    useSettingsStore.getState().setAnalyticsConsent('granted')
    expect(calls.consent.at(-1)).toBe(true)
    expect(calls.sentry).toBe(1)
    expect(calls.tracked).toEqual(['analytics_opted_in', 'app_installed'])
  })

  it('stays off after a no', () => {
    useSettingsStore.getState().setAnalyticsConsent('denied')
    expect(calls.consent.at(-1)).toBe(false)
    expect(calls).toMatchObject({ tracked: [], sentry: 0 })
  })

  it('stops with a reset, and asks again instead of starting by itself', () => {
    useSettingsStore.getState().setAnalyticsConsent('granted')
    calls.tracked.length = 0
    useSettingsStore.getState().resetSettings()
    stop() // the next start
    stop = initAnalytics()
    expect(calls.consent.at(-1)).toBe(false)
    expect(calls.tracked).toEqual([])
    expect(shouldPromptForConsent(useSettingsStore.getState().analyticsConsent)).toBe(true)
  })
})

it('asks again after damaged settings, even when an old yes can be read in them', async () => {
  vi.resetModules()
  disk.set('app-settings', '{"state":{"analyticsConsent":"granted"')
  calls.consent.length = 0
  calls.sentry = 0
  const { initAnalytics: start } = await import('../utils/analyticsBootstrap')
  const { startFresh } = await import('../utils/storageRecovery')
  const settings = (await import('../store/settingsStore')).useSettingsStore
  const stop = start()
  await vi.waitFor(async () => {
    await startFresh()
    expect(settings.persist.hasHydrated()).toBe(true)
  })
  expect(calls.consent).not.toContain(true)
  expect(calls.sentry).toBe(0)
  expect(shouldPromptForConsent(settings.getState().analyticsConsent)).toBe(true)
  stop()
})
