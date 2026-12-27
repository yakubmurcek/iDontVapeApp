/** Regressions from the 2026-12-26 bug hunt. All times are local. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let uuid = 0
vi.mock('expo-crypto', () => ({ randomUUID: () => `id-${uuid++}` }))
vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}))

const { useUserStore } = await import('../store/userStore')
const { useOnboardingStore } = await import('../store/onboardingStore')
const { useLogsStore } = await import('../store/logsStore')
const { useSettingsStore } = await import('../store/settingsStore')
const { TIMELINE, formatStageTime, nextStage, stageLabel } = await import('../constants/timeline')
const { lastVapeAt } = await import('../utils/calendar')
const { todayCardState } = await import('../utils/dailyLoop')
const { shareHeadline } = await import('../utils/format')
const { planNotifications } = await import('../utils/notificationPlan')
const { MS_PER_DAY, MS_PER_HOUR, localDateKey } = await import('../utils/quit')

const dec = (day: number, h = 12, m = 0) => new Date(2026, 11, day, h, m)
const profile = () => ({
  lastVapeAt: new Date(),
  weeklySpend: 35,
  currency: 'USD',
  motivation: '',
  triggers: [],
  riskWindow: null,
  plans: {},
})

describe('share picture headline', () => {
  it('never says zero and gets the plural right', () => {
    expect(shareHeadline(10 * 60_000)).toEqual({ kicker: 'My vape-free run', big: 'starts now' })
    expect(shareHeadline(MS_PER_HOUR).big).toBe('1 hour')
    expect(shareHeadline(5.9 * MS_PER_HOUR).big).toBe('5 hours')
    expect(shareHeadline(MS_PER_DAY).big).toBe('1 day')
    expect(shareHeadline(12 * MS_PER_DAY).big).toBe('12 days')
  })
})

describe('stage times and labels', () => {
  it('never says "1 hours", "60 min" or "0 min" on the way to any stage', () => {
    const seen = new Set<string>()
    for (let minute = 0; minute < 100 * 24 * 60; minute++) {
      const run = minute / 60
      const next = nextStage(run)
      if (next) seen.add(formatStageTime(next.hours - run))
    }
    expect([...seen].filter((t) => /^(1 \w+s|60 min|0 .*)$/.test(t))).toEqual([])
    expect(formatStageTime(1.4)).toBe('1 hour')
  })

  it('only the latest stage reached is "now"', () => {
    const run = 50
    const labels = TIMELINE.map((s) => stageLabel(s, run))
    expect(labels.filter((l) => l.startsWith('Now in'))).toHaveLength(1)
    expect(stageLabel(TIMELINE[0], run)).toBe(`Reached at ${formatStageTime(TIMELINE[0].hours)}`)
    expect(labels.at(-1)).toBe('Coming up at 1 year')
  })
})

describe('"Yesterday" answered just before midnight', () => {
  it('keeps its day when onboarding ends after midnight', () => {
    vi.useFakeTimers()
    vi.setSystemTime(dec(5, 23, 58))
    useOnboardingStore.getState().setLastVapeDaysAgo(1)
    useOnboardingStore.getState().confirmLastVape()
    const draft = useOnboardingStore.getState()
    vi.useRealTimers()
    expect(lastVapeAt(draft, dec(6, 0, 2))).toEqual(dec(4, 23, 58))
  })

  it('"Just now" stays now', () => {
    const answer = {
      lastVapeDaysAgo: 0,
      lastVapeOn: null,
      lastVapeAnsweredAt: dec(5, 23, 58).toISOString(),
    }
    expect(lastVapeAt(answer, dec(6, 0, 2))).toEqual(dec(6, 0, 2))
  })
})

describe('texts that must stay true', () => {
  const source = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8')

  it('no promise of an exact lead time, a fixed week or the top spot', () => {
    // The morning heads-up comes after 6:00, inside its own window.
    expect(source('app/onboarding/when.tsx')).not.toContain('30 minutes before')
    // The trend compares halves of the days with a check-in, not weeks.
    expect(source('app/(main)/progress.tsx')).not.toContain('a week ago')
    // A plan for the trigger comes first.
    expect(source('app/(main)/sos.tsx')).not.toContain('at the top')
  })

  it('the slip sheet goes back to the Today below it, not to a second one', () => {
    expect(source('app/(main)/slip.tsx')).toContain("router.dismissTo('/(main)')")
    expect(source('app/(main)/slip.tsx')).not.toContain("router.replace('/(main)')")
  })
})
