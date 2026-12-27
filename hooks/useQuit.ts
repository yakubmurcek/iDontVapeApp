/**
 * Live quit numbers for screens: re-computed on a timer so the clock moves
 * while the screen is open.
 */
import { useLogsStore } from '@/store/logsStore'
import { useUserStore } from '@/store/userStore'
import { computeQuitStats, moneySaved, nowIncluding, type QuitStats, type Slip } from '@/utils/quit'
import { useEffect, useMemo, useState } from 'react'

export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

export interface QuitSnapshot extends QuitStats {
  now: Date
  runStart: Date | null
  saved: number
  /** Slips, oldest first. */
  slipDates: Slip[]
  weeklySpend: number
  currency: string
}

export function useQuit(intervalMs?: number): QuitSnapshot {
  const ticked = useNow(intervalMs)
  const quitDate = useUserStore((s) => s.quitDate)
  const weeklySpend = useUserStore((s) => s.weeklySpend)
  const currency = useUserStore((s) => s.currency)
  const logs = useLogsStore((s) => s.logs)

  const slipDates = useMemo(
    () =>
      logs
        .filter((l) => l.entryType === 'relapse')
        .map((l) => ({ at: l.timestamp, dayStart: l.dayStart }))
        .reverse(),
    [logs],
  )

  const now = useMemo(
    () => nowIncluding(ticked, [quitDate, slipDates.at(-1)?.at]),
    [ticked, quitDate, slipDates],
  )

  return useMemo(() => {
    const stats = computeQuitStats({ quitDate, slipDates, now })
    const runStart = quitDate ? new Date(now.getTime() - stats.currentRunMs) : null
    return {
      ...stats,
      now,
      runStart,
      saved: moneySaved(weeklySpend, stats.totalVapeFreeMs),
      slipDates,
      weeklySpend,
      currency,
    }
  }, [quitDate, slipDates, now, weeklySpend, currency])
}
