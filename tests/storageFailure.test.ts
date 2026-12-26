import { beforeEach, describe, expect, it, vi } from 'vitest'

// A phone that cannot read storage for a moment must never lose the user's
// history: a failed read is not the same as "nothing saved".
const disk = vi.hoisted(() => ({ data: new Map<string, string>(), failReads: 0 }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => {
      if (disk.failReads > 0) {
        disk.failReads--
        throw new Error('read failed')
      }
      return disk.data.get(key) ?? null
    }),
    setItem: vi.fn(async (key: string, value: string) => void disk.data.set(key, value)),
    removeItem: vi.fn(async (key: string) => void disk.data.delete(key)),
  },
}))

// What the stores really write: text that is not this shape counts as damaged.
const YEAR_OF_LOGS = '{"state":{"logs":["a year of logs"]},"version":2}'

const { asyncStorageAdapter } = await import('../utils/asyncStorageAdapter')

describe('asyncStorageAdapter', () => {
  beforeEach(async () => {
    disk.failReads = 0
    await asyncStorageAdapter.removeItem('vaping-logs')
    disk.data.set('vaping-logs', YEAR_OF_LOGS)
  })

  it('retries a read that fails once', async () => {
    disk.failReads = 1
    expect(await asyncStorageAdapter.getItem('vaping-logs')).toBe(YEAR_OF_LOGS)
  })

  it('reports a read that keeps failing instead of answering "nothing saved"', async () => {
    disk.failReads = 100
    await expect(asyncStorageAdapter.getItem('vaping-logs')).rejects.toThrow('read failed')
  })

  it('never writes over data it could not read', async () => {
    disk.failReads = 100
    await Promise.resolve(asyncStorageAdapter.getItem('vaping-logs')).catch(() => {})
    await asyncStorageAdapter.setItem('vaping-logs', 'one new entry')
    expect(disk.data.get('vaping-logs')).toBe(YEAR_OF_LOGS)

    // Readable again: writes work again.
    disk.failReads = 0
    expect(await asyncStorageAdapter.getItem('vaping-logs')).toBe(YEAR_OF_LOGS)
    await asyncStorageAdapter.setItem('vaping-logs', 'a year and a day')
    expect(disk.data.get('vaping-logs')).toBe('a year and a day')
  })

  it('still lets the user delete data that could not be read', async () => {
    disk.failReads = 100
    await Promise.resolve(asyncStorageAdapter.getItem('vaping-logs')).catch(() => {})
    await asyncStorageAdapter.removeItem('vaping-logs')
    await asyncStorageAdapter.setItem('vaping-logs', 'fresh start')
    expect(disk.data.get('vaping-logs')).toBe('fresh start')
  })
})
