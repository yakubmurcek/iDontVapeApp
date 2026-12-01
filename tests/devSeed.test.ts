import { describe, expect, it, vi } from 'vitest'

// Only the env gate is under test: the stores it would write to are stubbed.
vi.mock('@/store/logsStore', () => ({ useLogsStore: {} }))
vi.mock('@/store/settingsStore', () => ({ useSettingsStore: {} }))
vi.mock('@/store/userStore', () => ({ useUserStore: {} }))

const { devSeedFromEnv } = await import('../utils/devSeed')

describe('devSeedFromEnv', () => {
  it('is inert outside development, whatever the variable says', () => {
    for (const value of ['day0', 'day3', 'closed', 'slip', 'sky']) {
      expect(devSeedFromEnv(false, value)).toBeNull()
    }
  })

  it('accepts only the known seeds in development', () => {
    expect(devSeedFromEnv(true, 'day0')).toBe('day0')
    expect(devSeedFromEnv(true, 'slip')).toBe('slip')
    expect(devSeedFromEnv(true, 'sky')).toBe('sky')
    expect(devSeedFromEnv(true, undefined)).toBeNull()
    expect(devSeedFromEnv(true, '')).toBeNull()
    expect(devSeedFromEnv(true, 'DAY3')).toBeNull()
  })
})
