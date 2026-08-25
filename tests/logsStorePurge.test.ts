import { describe, expect, it, vi } from 'vitest'

import { purgeLegacyCravingLostLogs, VapingLog } from '../store/logsStore'

// The store module wires zustand persist to real native storage on import.
// Both natives get stubbed so the module loads cleanly under node. vi.mock is
// hoisted above the imports, so the store never touches the real modules.
vi.mock('expo-crypto', () => ({
  randomUUID: () => 'test-log-id',
}))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}))

// Cast is intentional: legacy rows carry an entry type that no longer exists
// in LogEntryType, which is exactly what rehydration must tolerate.
function logOf(id: string, entryType: string): VapingLog {
  return {
    id,
    timestamp: new Date('2026-01-15T10:00:00').toISOString(),
    entryType,
  } as unknown as VapingLog
}

describe('purgeLegacyCravingLostLogs', () => {
  it('drops retired cravingLost rows and keeps every live entry type', () => {
    const persisted = [
      logOf('a', 'dailyCheckIn'),
      logOf('b', 'cravingLost'),
      logOf('c', 'cravingResisted'),
      logOf('d', 'relapse'),
      logOf('e', 'cravingLost'),
    ]

    const result = purgeLegacyCravingLostLogs(persisted)

    expect(result.map((l) => l.id)).toEqual(['a', 'c', 'd'])
    expect(result.some((l) => (l.entryType as string) === 'cravingLost')).toBe(false)
  })

  it('leaves already-clean data untouched', () => {
    const clean = [logOf('a', 'cravingResisted'), logOf('b', 'relapse')]

    expect(purgeLegacyCravingLostLogs(clean)).toHaveLength(2)
  })
})
