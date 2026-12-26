import { expect, it, vi } from 'vitest'

// "Reset all data" with no connection: the analytics flush never comes back.
const disk = vi.hoisted(() => new Map<string, string>())
vi.mock('expo-crypto', () => ({ randomUUID: () => 'id' }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => disk.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => void disk.set(key, value)),
    removeItem: vi.fn(async (key: string) => void disk.delete(key)),
    multiRemove: vi.fn(async (keys: string[]) => keys.forEach((key) => disk.delete(key))),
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
const { useUserStore } = await import('../store/userStore')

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
