import { beforeEach, expect, it, vi } from 'vitest'

// "Reset all data" with no connection: the analytics flush never comes back.
const disk = vi.hoisted(() => new Map<string, string>())
const fail = vi.hoisted(() => ({ remove: false, write: '', order: [] as string[] }))
vi.mock('expo-crypto', () => ({ randomUUID: () => 'id' }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => disk.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      if (key === fail.write) throw new Error('disk full')
      fail.order.push(`write ${key}`)
      disk.set(key, value)
    }),
    removeItem: vi.fn(async (key: string) => void disk.delete(key)),
    multiRemove: vi.fn(async (keys: string[]) => {
      if (fail.remove) throw new Error('storage')
      fail.order.push(`remove ${keys.join()}`)
      keys.forEach((key) => disk.delete(key))
    }),
  },
}))
vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@/utils/analytics', async (original) => ({
  ...(await original<typeof import('../utils/analytics')>()),
  flush: () => new Promise<void>(() => {}),
}))
vi.mock('@/utils/crashReporting', () => ({ clearCrashReportingContext: () => {} }))
vi.mock('@/utils/notificationSync', () => ({ syncNotifications: async () => {} }))

const { resetAppData } = await import('../utils/appReset')
const { useLogsStore } = await import('../store/logsStore')
const { usePaywallGateStore } = await import('../store/paywallGateStore')
const { useSettingsStore } = await import('../store/settingsStore')
const { useUserStore } = await import('../store/userStore')

beforeEach(() => {
  Object.assign(fail, { remove: false, write: '', order: [] })
})

it('deletes the data at once, without waiting for the network', async () => {
  await vi.waitFor(() => expect(useUserStore.persist.hasHydrated()).toBe(true))
  useUserStore.setState({ hasCompletedOnboarding: true, motivation: 'my reason' })
  useLogsStore.getState().addLog('relapse', { note: 'private note' })

  const done = await Promise.race([
    resetAppData().then(() => 'done'),
    new Promise((resolve) => setTimeout(() => resolve('still waiting'), 500)),
  ])
  expect(done).toBe('done')
  expect(useLogsStore.getState().logs).toEqual([])
  expect(useUserStore.getState().hasCompletedOnboarding).toBe(false)
  expect([...disk.values()].join()).not.toMatch(/my reason|private note/)
})

it('keeps an analytics opt-out, and forgets a yes', async () => {
  await vi.waitFor(() => expect(useSettingsStore.persist.hasHydrated()).toBe(true))
  useSettingsStore.getState().setAnalyticsConsent('denied')
  await resetAppData()
  expect(useSettingsStore.getState().analyticsConsent).toBe('denied')
  expect(disk.get('app-settings')).toContain('"analyticsConsent":"denied"')

  useSettingsStore.getState().setAnalyticsConsent('granted')
  await resetAppData()
  expect(useSettingsStore.getState().analyticsConsent).toBe('unset')
})

it('deletes the stored copies before anything else, and locks the app again', async () => {
  useUserStore.setState({ hasCompletedOnboarding: true, motivation: 'my reason' })
  usePaywallGateStore.getState().unlock('freeWindow')
  await new Promise((resolve) => setTimeout(resolve, 5))
  fail.order.length = 0
  await resetAppData()
  expect(fail.order[0]).toMatch(/^remove .*user-profile.*vaping-logs/)
  expect(usePaywallGateStore.getState().isLocked).toBe(true)
})

it('also deletes the history of sent reminders', async () => {
  disk.set('notificationPlannedTimes', '[{"t":1,"type":"slip"}]')
  disk.set('lastHandledNotificationDate', '1')
  await resetAppData()
  expect(disk.has('notificationPlannedTimes')).toBe(false)
  expect(disk.has('lastHandledNotificationDate')).toBe(false)
})

it('also deletes the copies kept of damaged data', async () => {
  disk.set('vaping-logs-backup', '["private note"]')
  await resetAppData()
  expect(disk.has('vaping-logs-backup')).toBe(false)
})

it('says so when the data could not be deleted, and keeps it whole', async () => {
  useUserStore.setState({ hasCompletedOnboarding: true, motivation: 'my reason' })
  await new Promise((resolve) => setTimeout(resolve, 5))
  fail.remove = true
  await expect(resetAppData()).rejects.toThrow('storage')
  expect(useUserStore.getState().motivation).toBe('my reason')
  expect(disk.get('user-profile')).toContain('my reason')
})

it('says so when the old settings could not be replaced', async () => {
  useSettingsStore.getState().setDailyReminderTime('22:00')
  await new Promise((resolve) => setTimeout(resolve, 5))
  fail.write = 'app-settings'
  await expect(resetAppData()).rejects.toThrow('app-settings')
})

it('keeps an opt-out through damaged settings and a reset, and deletes the damaged copy', async () => {
  disk.clear()
  disk.set('app-settings', '{"state":{"analyticsConsent":"denied","dailyRem')
  vi.resetModules()
  const { useSettingsStore: settings } = await import('../store/settingsStore')
  const { startFresh } = await import('../utils/storageRecovery')
  const { damagedKeys } = await import('../utils/asyncStorageAdapter')
  const { resetAppData: reset } = await import('../utils/appReset')
  await vi.waitFor(() => expect(damagedKeys()).toEqual(['app-settings']))
  await startFresh()
  expect(disk.has('app-settings-backup')).toBe(true)

  await reset()
  expect(settings.getState().analyticsConsent).toBe('denied')
  expect(disk.get('app-settings')).toContain('"analyticsConsent":"denied"')
  expect(disk.has('app-settings-backup')).toBe(false)
})
