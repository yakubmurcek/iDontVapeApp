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

describe('starting again after "Reset all data"', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    return () => vi.useRealTimers()
  })

  it('is day 1 with its step, but the free window does not restart', () => {
    const first = dec(1, 9)
    vi.setSystemTime(first)
    useUserStore.getState().completeOnboarding(profile())
    vi.setSystemTime(dec(20, 9))
    useUserStore.getState().clearData()
    useLogsStore.getState().clearLogs()
    useSettingsStore.getState().resetSettings()
    useUserStore.getState().completeOnboarding(profile())

    const { onboardedAt, programStartedAt } = useUserStore.getState()
    expect(onboardedAt).toBe(first.toISOString())
    const card = todayCardState({ logs: [], now: new Date(), startedAt: programStartedAt })
    expect(card).toMatchObject({ kind: 'commit', day: 1, step: expect.anything() })
    const plan = planNotifications({
      now: new Date(),
      runStart: new Date(),
      onboardedAt,
      programStartedAt,
      reminderTime: '20:00',
      riskWindow: null,
      until: null,
      closedToday: false,
    })
    expect(plan.find((n) => n.type === 'dayTwo')?.fireAt.getDate()).toBe(21)
  })

  it('moving the free window start leaves the day count alone', () => {
    vi.setSystemTime(dec(20, 9))
    useUserStore.getState().completeOnboarding(profile())
    useUserStore.getState().setOnboardedAt(dec(1).toISOString())
    expect(useUserStore.getState().programStartedAt).toBe(dec(20, 9).toISOString())
  })

  it('a profile saved before the split keeps its day count', () => {
    const merge = useUserStore.persist.getOptions().merge!
    const old = { onboardedAt: dec(3).toISOString() }
    expect(merge(old, useUserStore.getInitialState()).programStartedAt).toBe(old.onboardedAt)
  })
})

describe('milestone pushes', () => {
  const milestones = (runStart: Date) =>
    planNotifications({
      now: new Date(runStart.getTime() + 60_000),
      runStart,
      onboardedAt: runStart.toISOString(),
      programStartedAt: runStart.toISOString(),
      reminderTime: '20:00',
      riskWindow: null,
      until: null,
      closedToday: false,
    }).filter((n) => n.type === 'stage' || n.type === 'anniversary')

  it.each([dec(6, 2, 15), dec(6, 22, 30)])('never fire at night (run from %s)', (start) => {
    const out = milestones(start)
    expect(out.length).toBeGreaterThan(3)
    for (const n of out) {
      expect(n.fireAt.getHours()).toBeGreaterThanOrEqual(9)
      expect(n.fireAt.getHours()).toBeLessThan(21)
    }
  })

  it('never claim a milestone before it is reached', () => {
    const start = dec(6, 22, 30)
    for (const n of milestones(start)) {
      const hours =
        n.type === 'anniversary'
          ? Number(n.data.days) * 24
          : TIMELINE.find((s) => s.id === n.data.stageId)!.hours
      expect(n.fireAt.getTime()).toBeGreaterThanOrEqual(start.getTime() + hours * MS_PER_HOUR)
    }
  })
})

describe('the first week with a craving time', () => {
  /** Opens the app every morning and closes each day at 19:54, before the reminder. */
  function received(start: Date, days: number, closes: boolean) {
    const got: { at: Date; type: string }[] = []
    let pending: { fireAt: Date; type: string }[] = []
    const open = (now: Date, closedToday: boolean) => {
      for (const n of pending) if (n.fireAt <= now) got.push({ at: n.fireAt, type: n.type })
      pending = planNotifications({
        now,
        runStart: start,
        onboardedAt: start.toISOString(),
        programStartedAt: start.toISOString(),
        reminderTime: '20:00',
        riskWindow: { start: 18, end: 22, label: 'Evening' },
        until: null,
        closedToday,
        sentAt: got,
      })
    }
    open(start, false)
    for (let d = start.getDate() + 1; d <= start.getDate() + days; d++) {
      open(dec(d, 8), false)
      open(dec(d, 9, 30), false)
      if (closes) open(dec(d, 19, 54), true)
    }
    return got
  }

  it.each([
    [dec(6, 22, 30), true],
    [dec(6, 22, 30), false],
    [dec(6, 15), true],
    [dec(6, 15), false],
  ])('still brings "One week" and that day\'s heads-up (start %s, closes %s)', (start, closes) => {
    const got = received(start, 12, closes)
    const week = got.filter((n) => n.type === 'anniversary')
    expect(week).toHaveLength(1)
    const sameDay = got.filter((n) => localDateKey(n.at) === localDateKey(week[0].at))
    expect(sameDay.map((n) => n.type).sort()).toEqual(['anniversary', 'riskWindow'])
  })

  it('does not send two pushes in the same minute a week after a slip', () => {
    const slip = dec(6, 2, 15)
    const plan = planNotifications({
      now: slip,
      runStart: slip,
      onboardedAt: dec(1).toISOString(),
      programStartedAt: dec(1).toISOString(),
      reminderTime: '20:00',
      riskWindow: null,
      until: null,
      closedToday: false,
    })
    const week = plan.filter((n) => localDateKey(n.fireAt) === '2026-12-13')
    expect(week.map((n) => [n.type, n.fireAt.getHours()])).toEqual([
      ['anniversary', 9],
      ['reactivation', 10],
    ])
  })
})

describe('Today after midnight', () => {
  const startedAt = dec(1).toISOString()
  const evening = {
    id: 'a',
    timestamp: dec(5, 8).toISOString(),
    entryType: 'commit' as const,
    day: localDateKey(dec(5)),
  }

  it('still offers to close the evening they committed to, until 4:00', () => {
    const at = (now: Date) => todayCardState({ logs: [evening], now, startedAt })
    expect(at(dec(5, 23, 50))).toMatchObject({ kind: 'step', day: 5 })
    expect(at(dec(6, 0, 10))).toEqual(at(dec(5, 23, 50)))
    expect(at(dec(6, 4, 0))).toMatchObject({ kind: 'commit', day: 6 })
  })

  it('shows the plan picked after midnight', () => {
    const picked = { ...evening, id: 'b', day: localDateKey(dec(6)), tactic: 'A walk' as const }
    const card = todayCardState({ logs: [picked, evening], now: dec(6, 0, 32), startedAt })
    expect(card).toMatchObject({ kind: 'step', day: 5, plan: 'A walk' })
  })

  it('without a commitment the evening before, asks about the new day', () => {
    expect(todayCardState({ logs: [], now: dec(6, 0, 10), startedAt })).toMatchObject({
      kind: 'commit',
      day: 6,
    })
  })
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
