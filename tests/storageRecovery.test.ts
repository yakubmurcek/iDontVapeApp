import { afterEach, expect, it, vi } from 'vitest'

// Launch on a phone that cannot read one of its stores.
const disk = vi.hoisted(() => ({
  data: new Map<string, string>(),
  unreadable: new Set<string>(),
  failWrites: 0,
}))
const sent = vi.hoisted(() => ({ consent: [] as boolean[] }))
vi.mock('expo-crypto', () => ({ randomUUID: () => `new-${Math.random()}` }))
vi.mock('expo-localization', () => ({ getLocales: () => [{ regionCode: 'US' }] }))
vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@/utils/crashReporting', () => ({
  initSentry: () => {},
  setCrashReportingConsent: () => {},
}))
vi.mock('@/utils/analytics', async (original) => ({
  ...(await original<typeof import('../utils/analytics')>()),
  setAnalyticsConsent: (granted: boolean) => void sent.consent.push(granted),
}))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => {
      if (disk.unreadable.has(key)) throw new Error('read failed')
      return disk.data.get(key) ?? null
    },
    setItem: async (key: string, value: string) => {
      if (disk.failWrites > 0) {
        disk.failWrites--
        throw new Error('write failed')
      }
      disk.data.set(key, value)
    },
    removeItem: async (key: string) => void disk.data.delete(key),
    multiRemove: async (keys: string[]) => keys.forEach((key) => disk.data.delete(key)),
  },
}))

async function launch(unreadable: string[]) {
  vi.resetModules()
  disk.unreadable = new Set(unreadable)
  sent.consent.length = 0
  const logs = (await import('../store/logsStore')).useLogsStore
  const settings = (await import('../store/settingsStore')).useSettingsStore
  const user = (await import('../store/userStore')).useUserStore
  const adapter = await import('../utils/asyncStorageAdapter')
  const recovery = await import('../utils/storageRecovery')
  await new Promise((resolve) => setTimeout(resolve, 450))
  return { logs, settings, user, adapter, recovery }
}
const save = (key: string, state: unknown, version = 1) =>
  disk.data.set(key, JSON.stringify({ state, version }))
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

afterEach(() => {
  disk.data.clear()
  disk.unreadable.clear()
  disk.failWrites = 0
})

it('reports a profile that cannot be read, and opens it on the next try', async () => {
  save('user-profile', { hasCompletedOnboarding: true, motivation: 'my reason' })
  const { user, adapter, recovery } = await launch(['user-profile'])
  expect(user.persist.hasHydrated()).toBe(false)
  expect(adapter.hasUnreadableData()).toBe(true)

  await recovery.retryFailedReads()
  expect(adapter.hasUnreadableData()).toBe(true) // still broken: still reported

  disk.unreadable.clear()
  await recovery.retryFailedReads()
  expect(adapter.hasUnreadableData()).toBe(false)
  expect(user.persist.hasHydrated()).toBe(true)
  expect(user.getState().motivation).toBe('my reason')
})

it('reports nothing on a healthy phone', async () => {
  const { adapter, recovery } = await launch([])
  expect(adapter.hasUnreadableData()).toBe(false)
  expect(recovery.allDataLoaded()).toBe(true)
})

it('is not ready while only the logs or only the settings are missing', async () => {
  for (const key of ['vaping-logs', 'app-settings']) {
    const { adapter, recovery } = await launch([key])
    expect(adapter.hasUnreadableData()).toBe(true)
    expect(recovery.allDataLoaded()).toBe(false)
  }
})

it('keeps an entry made while the logs could not be read, next to the old ones', async () => {
  const old = { id: 'old', timestamp: '2026-12-01T10:00:00.000Z', entryType: 'relapse' }
  save('vaping-logs', { logs: [old] })
  const { logs, recovery } = await launch(['vaping-logs'])
  logs.getState().addLog('cravingResisted')
  disk.unreadable.clear()
  await recovery.retryFailedReads()
  await settle()
  expect(logs.getState().logs.map((l) => l.entryType)).toEqual(['cravingResisted', 'relapse'])
  expect(disk.data.get('vaping-logs')).toMatch(/cravingResisted.*relapse/)
})

it('never starts analytics on settings it could not read, and keeps a no said meanwhile', async () => {
  save('app-settings', { analyticsConsent: 'granted' })
  const { settings, recovery } = await launch(['app-settings'])
  const { initAnalytics } = await import('../utils/analyticsBootstrap')
  const stop = initAnalytics()
  expect(sent.consent).not.toContain(true)

  settings.getState().setAnalyticsConsent('denied')
  disk.unreadable.clear()
  await recovery.retryFailedReads()
  await settle()
  expect(sent.consent).not.toContain(true)
  expect(settings.getState().analyticsConsent).toBe('denied')
  expect(disk.data.get('app-settings')).toContain('"analyticsConsent":"denied"')
  stop()
})

it('tries a failed write again, so an opt-out is not forgotten', async () => {
  save('app-settings', { analyticsConsent: 'granted' })
  const { settings } = await launch([])
  disk.failWrites = 1
  settings.getState().setAnalyticsConsent('denied')
  await new Promise((resolve) => setTimeout(resolve, 150))
  expect(disk.data.get('app-settings')).toContain('"analyticsConsent":"denied"')
})

const BROKEN = '{"state":{"logs":[{"id":"old","note":"three weeks'

it('covers the app when saved data is damaged, and does not touch it', async () => {
  for (const raw of [BROKEN, 'null', '{}']) {
    disk.data.set('vaping-logs', raw)
    const { logs, adapter, recovery } = await launch([])
    expect(adapter.hasUnreadableData()).toBe(true)
    expect(adapter.damagedKeys()).toEqual(['vaping-logs'])
    expect(recovery.dataReady()).toBe(false)
    logs.getState().addLog('cravingResisted')
    await recovery.retryFailedReads()
    await settle()
    expect(disk.data.get('vaping-logs')).toBe(raw)
  }
})

it('starts fresh only with a copy of the damaged text, and leaves the rest alone', async () => {
  disk.data.set('vaping-logs', BROKEN)
  save('user-profile', { hasCompletedOnboarding: true, motivation: 'my reason' })
  const { logs, user, adapter, recovery } = await launch([])
  disk.failWrites = 1
  await expect(recovery.startFresh()).rejects.toThrow()
  expect(disk.data.get('vaping-logs')).toBe(BROKEN)
  expect(adapter.hasUnreadableData()).toBe(true)

  await recovery.startFresh()
  expect(JSON.parse(disk.data.get('vaping-logs-backup') as string)).toEqual([BROKEN])
  expect(recovery.dataReady()).toBe(true)
  expect(user.getState().motivation).toBe('my reason')
  logs.getState().addLog('cravingResisted')
  await settle()
  expect(disk.data.get('vaping-logs')).toContain('cravingResisted')
})

it('keeps the first copy when the data is damaged a second time', async () => {
  disk.data.set('vaping-logs-backup', JSON.stringify(['first']))
  disk.data.set('vaping-logs', BROKEN)
  const { recovery } = await launch([])
  await recovery.startFresh()
  expect(JSON.parse(disk.data.get('vaping-logs-backup') as string)).toEqual(['first', BROKEN])
})

it('damaged settings never turn analytics on, unless a yes can still be read in them', async () => {
  disk.data.set('app-settings', '{"state":{"analyticsCon')
  const first = await launch([])
  await first.recovery.startFresh()
  expect(first.settings.getState().analyticsConsent).toBe('denied')

  disk.data.set('app-settings', '{"state":{"analyticsConsent":"granted"')
  const second = await launch([])
  await second.recovery.startFresh()
  expect(second.settings.getState().analyticsConsent).not.toBe('denied')
})

it('is not ready for a sheet from a notification while the cover is up', async () => {
  const { recovery, adapter } = await launch(['onboarding-draft'])
  expect(adapter.hasUnreadableData()).toBe(true)
  expect(recovery.dataReady()).toBe(false)
})
