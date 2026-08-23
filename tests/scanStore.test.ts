import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ScanMetrics } from '../store/scanStore'
import { useScanStore } from '../store/scanStore'

// analytics.ts imports posthog-react-native at module load. Mock it so the
// store can be imported under node (same pattern as analyticsGate.test.ts).
vi.mock('posthog-react-native', () => ({ default: class {} }))

// scanStore's persist middleware goes through the RN AsyncStorage adapter;
// swap in an in-memory stand-in so the store runs under node.
vi.mock('@react-native-async-storage/async-storage', () => {
  const memory = new Map<string, string>()
  return {
    default: {
      getItem: async (key: string) => memory.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        memory.set(key, value)
      },
      removeItem: async (key: string) => {
        memory.delete(key)
      },
    },
  }
})

const METRICS: ScanMetrics = {
  systemIntegrity: 50,
  lungRecovery: 50,
  heartRecovery: 50,
  oxygenEfficiency: 50,
  toxinClearance: 50,
  neuralReset: 50,
}

/**
 * Scan on day `day` of the run: Mar 11 + `day`, always a full 24h after the
 * previous scan so both availability gates pass (new local date key + 20h rail).
 */
function scanOnDay(day: number) {
  vi.setSystemTime(new Date(2026, 2, 11 + day, 10, 0, 0, 0))
  return useScanStore.getState().performScan(METRICS)
}

describe('streak freeze earning (user-decided rule: earn per week, cap 2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useScanStore.setState({
      lastScanAt: null,
      lastScanLocalDate: null,
      lastScanMetrics: null,
      scanStreak: 0,
      streakFreezes: 0,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('banks one freeze on the 7th consecutive scan day', () => {
    for (let day = 0; day < 7; day++) scanOnDay(day)

    const state = useScanStore.getState()
    expect(state.scanStreak).toBe(7)
    expect(state.streakFreezes).toBe(1)
  })

  it('banks a second freeze on the 14th consecutive day', () => {
    for (let day = 0; day < 14; day++) scanOnDay(day)

    expect(useScanStore.getState().streakFreezes).toBe(2)
  })

  it('caps the banked balance at two', () => {
    for (let day = 0; day < 21; day++) scanOnDay(day)

    expect(useScanStore.getState().streakFreezes).toBe(2)
  })

  it('grants nothing before a full week completes', () => {
    for (let day = 0; day < 3; day++) scanOnDay(day)
    expect(useScanStore.getState().streakFreezes).toBe(0)

    for (let day = 3; day < 6; day++) scanOnDay(day)
    expect(useScanStore.getState().streakFreezes).toBe(0)
  })
})
