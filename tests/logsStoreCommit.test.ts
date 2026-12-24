import { beforeEach, describe, expect, it, vi } from 'vitest'

let uuid = 0
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${uuid++}` }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}))

const { getLogTitle, useLogsStore } = await import('../store/logsStore')

describe('saveCommit', () => {
  beforeEach(() => useLogsStore.getState().clearLogs())

  it('keeps one commitment per day, and keeps the plan a later commit lacks', () => {
    const { saveCommit } = useLogsStore.getState()
    saveCommit('2026-12-02', 'A walk')
    saveCommit('2026-12-02')
    saveCommit('2026-12-03')
    const commits = useLogsStore.getState().logs.filter((l) => l.entryType === 'commit')
    expect(commits).toHaveLength(2)
    expect(commits.find((c) => c.day === '2026-12-02')?.tactic).toBe('A walk')
  })

  it('does not count as a beaten craving or a slip', () => {
    useLogsStore.getState().saveCommit('2026-12-02')
    expect(useLogsStore.getState().getCravingsResisted()).toBe(0)
    expect(useLogsStore.getState().getRelapseCount()).toBe(0)
    expect(getLogTitle('commit')).toBe('Commitment')
  })
})
