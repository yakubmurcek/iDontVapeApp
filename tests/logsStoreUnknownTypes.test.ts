import { beforeEach, describe, expect, it, vi } from 'vitest'

import { dropUnknownLogTypes, useLogsStore, VapingLog } from '../store/logsStore'

const stored = vi.hoisted(() => ({ value: null as string | null }))

// The store persists to AsyncStorage; a stub hands it a saved state to load.
vi.mock('expo-crypto', () => ({
  randomUUID: () => 'test-log-id',
}))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => stored.value),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}))

function logOf(id: string, entryType: string): VapingLog {
  return {
    id,
    timestamp: new Date('2026-12-01T10:00:00').toISOString(),
    entryType,
  } as unknown as VapingLog
}

describe('dropUnknownLogTypes', () => {
  it('keeps known rows and drops types this build has never heard of', () => {
    const logs = [logOf('a', 'checkIn'), logOf('b', 'fromTheFuture'), logOf('c', 'relapse')]
    expect(dropUnknownLogTypes(logs).map((l) => l.id)).toEqual(['a', 'c'])
  })

  it('treats junk as no logs', () => {
    expect(dropUnknownLogTypes(undefined)).toEqual([])
    expect(dropUnknownLogTypes([null, 3, { id: 'x' }])).toEqual([])
  })
})

describe('loading saved logs', () => {
  beforeEach(() => {
    useLogsStore.setState({ logs: [] })
  })

  it('drops unknown rows on every load, with no version change', async () => {
    stored.value = JSON.stringify({
      state: { logs: [logOf('a', 'cravingResisted'), logOf('b', 'fromTheFuture')] },
      version: 1,
    })
    await useLogsStore.persist.rehydrate()
    expect(useLogsStore.getState().logs.map((l) => l.id)).toEqual(['a'])
  })
})
