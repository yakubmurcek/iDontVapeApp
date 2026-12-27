/**
 * Local development only: put the app into a named state for simulator
 * screenshots, so every Today card state can be checked without waiting days.
 * Set `EXPO_PUBLIC_DEV_SEED` when starting Metro (restart with `-c` to
 * change it). Inert unless `__DEV__`, so a stray variable in an EAS
 * environment can never touch a release build (same rule as the paywall
 * bypass in utils/paywallGate.ts).
 *
 * - `day0`:   just onboarded and committed, nothing else yet
 * - `day3`:   day 3, two closed days, three cravings beaten, committed today
 * - `closed`: `day3`, plus today's check-in (the day is closed)
 * - `slip`:   day 6, four closed days, a slip two hours ago, a plan for tomorrow
 * - `sky`:    twelve closed days, seven cravings beaten (a busy sky), in the free window
 */
import { type VapingLog, useLogsStore } from '@/store/logsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { tomorrowKey } from '@/utils/dailyLoop'
import { MS_PER_HOUR, localDateKey } from '@/utils/quit'

const SEEDS = ['day0', 'day3', 'closed', 'slip', 'sky'] as const
export type DevSeed = (typeof SEEDS)[number]

export function devSeedFromEnv(isDev: boolean, value: string | undefined): DevSeed | null {
  if (!isDev) return null
  return (SEEDS as readonly string[]).includes(value ?? '') ? (value as DevSeed) : null
}

let seq = 0
function entry(
  entryType: VapingLog['entryType'],
  at: Date,
  extra: Partial<VapingLog> = {},
): VapingLog {
  return { id: `seed-${seq++}`, timestamp: at.toISOString(), entryType, ...extra }
}

/** Local time on the day `daysAgo` days before `now`. */
function at(now: Date, daysAgo: number, hour: number, minute = 0): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute)
}

function build(seed: DevSeed, now: Date): { onboardedAt: Date; logs: VapingLog[] } {
  if (seed === 'day0') {
    const onboardedAt = new Date(now.getTime() - 5 * 60_000)
    return { onboardedAt, logs: [entry('commit', onboardedAt, { day: localDateKey(now) })] }
  }
  if (seed === 'slip') {
    const onboardedAt = at(now, 5, 9)
    const slip = new Date(now.getTime() - 2 * MS_PER_HOUR)
    return {
      onboardedAt,
      logs: [
        entry('commit', slip, { day: tomorrowKey(now), tactic: 'A walk' }),
        entry('relapse', slip, { trigger: 'social' }),
        entry('checkIn', at(now, 2, 21), { cravings: 1, mood: 4 }),
        entry('cravingResisted', at(now, 3, 17), { tactic: 'A walk' }),
        entry('checkIn', at(now, 3, 21), { cravings: 2, mood: 3 }),
        entry('cravingResisted', at(now, 4, 15), { tactic: 'Cold water' }),
        entry('checkIn', at(now, 4, 21), { cravings: 2, mood: 3 }),
        entry('cravingResisted', at(now, 5, 18), { tactic: 'Breathing' }),
        entry('cravingResisted', at(now, 5, 19), { tactic: 'Breathing' }),
        entry('checkIn', at(now, 5, 22), { cravings: 3, mood: 2 }),
      ],
    }
  }
  if (seed === 'sky') {
    const logs = [entry('commit', at(now, 0, 8), { day: localDateKey(now) })]
    for (let d = 1; d <= 12; d++) {
      logs.push(entry('checkIn', at(now, d, 21), { cravings: 1, mood: 4 }))
      if (d <= 7) logs.push(entry('cravingResisted', at(now, d, 17), { tactic: 'A walk' }))
    }
    // Onboarded 2 h ago, so the free window keeps the paywall away; the
    // stars come from the back-dated check-ins and cravings.
    return { onboardedAt: new Date(now.getTime() - 2 * MS_PER_HOUR), logs }
  }
  const onboardedAt = at(now, 2, 9)
  const logs = [
    entry('commit', at(now, 0, 8), { day: localDateKey(now) }),
    entry('checkIn', at(now, 1, 21), { cravings: 1, mood: 4 }),
    entry('cravingResisted', at(now, 1, 17), { tactic: 'A walk' }),
    entry('checkIn', at(now, 2, 21), { cravings: 2, mood: 3 }),
    entry('cravingResisted', at(now, 2, 18), { tactic: 'Breathing' }),
    entry('cravingResisted', at(now, 2, 12), { tactic: 'Cold water' }),
  ]
  if (seed === 'closed') logs.unshift(entry('checkIn', now, { cravings: 1, mood: 4 }))
  return { onboardedAt, logs }
}

/** Overwrite the stores with the seed once the logs store has loaded. */
export function applyDevSeed(seed: DevSeed): void {
  const run = () => {
    const now = new Date()
    const { onboardedAt, logs } = build(seed, now)
    const iso = onboardedAt.toISOString()
    useSettingsStore.getState().setFirstOnboardedAt(iso)
    useUserStore.setState({
      hasCompletedOnboarding: true,
      quitDate: iso,
      onboardedAt: iso,
      programStartedAt: iso,
      weeklySpend: 35,
      currency: 'USD',
      motivation: 'For my little sister. And my lungs on the stairs.',
      triggers: ['stress', 'social'],
      riskWindow: { start: 18, end: 22, label: 'Evening' },
      celebratedStageIds: [],
    })
    useLogsStore.setState({ logs })
    console.warn(`[devSeed] applied "${seed}" (dev only)`)
  }
  if (useLogsStore.persist.hasHydrated()) run()
  else {
    const unsub = useLogsStore.persist.onFinishHydration(() => {
      unsub()
      run()
    })
  }
}
