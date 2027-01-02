import { beforeEach, expect, it, vi } from 'vitest'

// The real analytics layer over a PostHog that forgets everything on reset, as the real one does.
const sdk = vi.hoisted(() => {
  process.env.EXPO_PUBLIC_POSTHOG_API_KEY = 'phc_test'
  return { props: {} as Record<string, unknown>, options: {} as Record<string, unknown> }
})
const disk = vi.hoisted(() => new Map<string, string>())
vi.mock('posthog-react-native', () => ({
  default: class {
    constructor(_key: string, options: Record<string, unknown>) {
      sdk.options = options
    }
    register(props: Record<string, unknown>) {
      sdk.props = { ...sdk.props, ...props }
    }
    unregister(name: string) {
      delete sdk.props[name]
    }
    reset() {
      sdk.props = {}
    }
    capture() {}
  },
}))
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
  initSentry: () => {},
  setCrashReportingConsent: () => {},
}))

const { initAnalytics } = await import('../utils/analyticsBootstrap')
const { allDataLoaded } = await import('../utils/storageRecovery')
const { useSettingsStore } = await import('../store/settingsStore')
const { useUserStore } = await import('../store/userStore')

beforeEach(async () => {
  await vi.waitFor(() => expect(allDataLoaded()).toBe(true))
})

it('keeps location lookup off and the context right, through a no and a new yes', () => {
  const stop = initAnalytics()
  const { setAnalyticsConsent } = useSettingsStore.getState()
  setAnalyticsConsent('granted')
  expect(sdk.options.disableGeoip).toBe(true)
  expect(sdk.props).toMatchObject({ $geoip_disable: true, onboarding_completed: false })

  useUserStore.setState({ hasCompletedOnboarding: true })
  useUserStore.getState().updateProfile({ weeklySpend: 20 })
  expect(sdk.props).toMatchObject({ onboarding_completed: true, has_spend: true })

  setAnalyticsConsent('denied')
  expect(sdk.props).toEqual({ $geoip_disable: true, app_environment: 'production' })
  setAnalyticsConsent('granted')
  expect(sdk.props).toMatchObject({ $geoip_disable: true, onboarding_completed: true })
  stop()
})

it('caps the weekly spend, in Settings as in onboarding', () => {
  useUserStore.getState().updateProfile({ weeklySpend: 999999999 })
  expect(useUserStore.getState().weeklySpend).toBe(100000)
})
