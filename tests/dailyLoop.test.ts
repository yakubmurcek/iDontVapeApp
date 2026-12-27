import { describe, expect, it } from 'vitest'
import { STEPS, shortTipForDay, stepForDay } from '../constants/steps'
import type { VapingLog } from '../store/logsStore'
import { checkInsThisWeek, lastWorkingTactic, topTrigger } from '../utils/checkins'
import {
  CLOUD_STAGE_DAYS,
  STAR_CAP_PER_KIND,
  cloudStageIndex,
  commitForDay,
  dayIndexSince,
  starCounts,
  starField,
  todayCardLabel,
  todayCardState,
  checkInDay,
  commitToTomorrowKey,
  tomorrowKey,
} from '../utils/dailyLoop'
import { MS_PER_DAY, computeQuitStats, programDayMisleads, localDateKey } from '../utils/quit'

let n = 0
function log(
  entryType: VapingLog['entryType'],
  at: Date,
  extra: Partial<VapingLog> = {},
): VapingLog {
  return { id: `l${n++}`, timestamp: at.toISOString(), entryType, ...extra }
}

const onboarded = new Date(2026, 11, 1, 14, 0)

describe('dayIndexSince', () => {
  it('counts local calendar days, onboarding day = 1', () => {
    const iso = onboarded.toISOString()
    expect(dayIndexSince(iso, new Date(2026, 11, 1, 23, 59))).toBe(1)
    expect(dayIndexSince(iso, new Date(2026, 11, 2, 0, 1))).toBe(2)
    expect(dayIndexSince(iso, new Date(2026, 11, 8, 9, 0))).toBe(8)
    expect(dayIndexSince(null, onboarded)).toBeNull()
  })
})

describe('todayCardState', () => {
  const now = new Date(2026, 11, 3, 10, 0)

  it('asks to commit when nothing happened today', () => {
    const state = todayCardState({ logs: [], now, startedAt: onboarded.toISOString() })
    expect(state).toMatchObject({ kind: 'commit', day: 3 })
    expect(state.kind === 'commit' && state.step?.id).toBe(STEPS[2].id)
  })

  it("shows today's step and the plan after committing", () => {
    const logs = [log('commit', now, { day: localDateKey(now), tactic: 'A walk' })]
    const state = todayCardState({ logs, now, startedAt: onboarded.toISOString() })
    expect(state).toMatchObject({ kind: 'step', day: 3, plan: 'A walk' })
  })

  it('honours a commitment made the night before ("Commit to tomorrow")', () => {
    const lastNight = new Date(2026, 11, 2, 22, 0)
    const logs = [log('commit', lastNight, { day: tomorrowKey(lastNight) })]
    expect(todayCardState({ logs, now, startedAt: onboarded.toISOString() }).kind).toBe('step')
  })

  it('ignores yesterday’s commitment', () => {
    const yesterday = new Date(2026, 11, 2, 9, 0)
    const logs = [log('commit', yesterday, { day: localDateKey(yesterday) })]
    expect(todayCardState({ logs, now, startedAt: onboarded.toISOString() }).kind).toBe('commit')
  })

  it('is closed once today has a check-in, committed or not', () => {
    const logs = [log('checkIn', now, { cravings: 1, mood: 3 })]
    expect(todayCardState({ logs, now, startedAt: onboarded.toISOString() }).kind).toBe('closed')
  })

  it('stays closed after a check-in past midnight, until the night is over', () => {
    const night = new Date(2026, 11, 4, 1, 0)
    const start = onboarded.toISOString()
    const logs = [
      log('commit', night, { day: localDateKey(night) }),
      log('checkIn', night, { day: localDateKey(checkInDay(night, start)) }),
    ]
    expect(todayCardState({ logs, now: night, startedAt: start })).toEqual({
      kind: 'closed',
      day: 3,
    })
    const morning = new Date(2026, 11, 4, 8, 0)
    expect(todayCardState({ logs, now: morning, startedAt: start }).kind).toBe('step')
  })

  it('a slip today does not close or reset the day', () => {
    const logs = [log('relapse', now), log('commit', now, { day: localDateKey(now) })]
    expect(todayCardState({ logs, now, startedAt: onboarded.toISOString() }).kind).toBe('step')
  })

  it('has no step after the seven written days', () => {
    const day9 = new Date(2026, 11, 9, 10, 0)
    const state = todayCardState({ logs: [], now: day9, startedAt: onboarded.toISOString() })
    expect(state.kind === 'commit' && state.step).toBeUndefined()
  })
})

describe('commit log entries do not leak into other numbers', () => {
  const now = new Date(2026, 11, 3, 21, 0)
  const commits = [
    log('commit', now, { day: localDateKey(now), tactic: 'A walk' }),
    log('commit', now, { day: tomorrowKey(now) }),
  ]

  it('are not check-ins, beaten cravings or slips', () => {
    expect(checkInsThisWeek(commits, now)).toBe(0)
    expect(starCounts(commits)).toEqual({ closedDays: 0, cravingsBeaten: 0 })
    // The plan on a commit is not "what worked last time".
    expect(lastWorkingTactic(commits)).toBeUndefined()
    expect(topTrigger(commits, 30, now)).toBeNull()
  })

  it('do not move time or money', () => {
    // useQuit and userStore read slips as entryType === 'relapse' only.
    const slipDates = commits.filter((l) => l.entryType === 'relapse').map((l) => l.timestamp)
    expect(slipDates).toEqual([])
    const stats = computeQuitStats({ quitDate: onboarded.toISOString(), slipDates, now })
    expect(stats.slipDays).toBe(0)
  })

  it('are found by day', () => {
    expect(commitForDay(commits, tomorrowKey(now))?.id).toBe(commits[1].id)
  })
})

describe('stars', () => {
  it('count closed days and beaten cravings, never slips or commits', () => {
    const d1 = new Date(2026, 11, 1, 21)
    const d2 = new Date(2026, 11, 2, 21)
    const logs = [
      log('checkIn', d1),
      log('checkIn', d2),
      log('cravingResisted', d2),
      log('relapse', d2),
      log('commit', d2, { day: localDateKey(d2) }),
    ]
    expect(starCounts(logs)).toEqual({ closedDays: 2, cravingsBeaten: 1 })
  })

  it('keep their positions as the sky fills, and are capped', () => {
    const few = starField({ closedDays: 2, cravingsBeaten: 1 })
    const more = starField({ closedDays: 5, cravingsBeaten: 4 })
    for (const s of few) expect(more.find((m) => m.key === s.key)).toMatchObject({ x: s.x, y: s.y })
    const full = starField({ closedDays: 500, cravingsBeaten: 500 })
    expect(full).toHaveLength(STAR_CAP_PER_KIND * 2)
  })

  it('sparkle only while they are new, and none is lost', () => {
    const near = (days: number, cravings: number) =>
      starField({ closedDays: days, cravingsBeaten: cravings })
        .filter((s) => !s.far)
        .map((s) => s.key)
    expect(near(1, 0)).toEqual(['d0'])
    expect(near(13, 7)).toEqual(['d11', 'd12', 'c6'])
    expect(near(500, 500)).toEqual(['d18', 'd19', 'c19'])
    expect(starField({ closedDays: 13, cravingsBeaten: 7 })).toHaveLength(20)
  })
})

describe('the label on the Today card', () => {
  const step = STEPS[0]
  it('counts programme days for someone who stopped when they installed', () => {
    expect(todayCardLabel({ kind: 'commit', day: 1, step }, false)).toBe('Day 1')
    expect(todayCardLabel({ kind: 'step', day: 1, step, plan: undefined }, false)).toBe(
      "Day 1 · today's step",
    )
    expect(todayCardLabel({ kind: 'closed', day: 1 }, false)).toBe('Day 1 · closed')
  })

  it('says today, without a number, for someone who stopped earlier', () => {
    expect(todayCardLabel({ kind: 'commit', day: 1, step }, true)).toBe('Today')
    expect(todayCardLabel({ kind: 'step', day: 1, step, plan: undefined }, true)).toBe(
      "Today's step",
    )
    expect(todayCardLabel({ kind: 'step', day: 9, step: undefined, plan: undefined }, true)).toBe(
      'Today',
    )
    expect(todayCardLabel({ kind: 'closed', day: 1 }, true)).toBe('Today · closed')
  })

  it('compares stop date and setup by the local day, not the hours', () => {
    const setup = new Date(2026, 11, 2, 0, 30).toISOString()
    expect(programDayMisleads(new Date(2026, 11, 1, 23, 50).toISOString(), setup)).toBe(true)
    expect(programDayMisleads(new Date(2026, 11, 2, 0, 5).toISOString(), setup)).toBe(false)
    // moved the stop date to a later day in Settings
    expect(programDayMisleads(new Date(2026, 11, 6, 9).toISOString(), setup)).toBe(true)
    expect(programDayMisleads(null, setup)).toBe(false)
    expect(programDayMisleads('nonsense', setup)).toBe(false)
  })
})

describe('cloud stage art', () => {
  it('moves forward with total days', () => {
    expect(cloudStageIndex(0)).toBe(0)
    expect(cloudStageIndex(CLOUD_STAGE_DAYS[1])).toBe(1)
    expect(cloudStageIndex(10_000)).toBe(CLOUD_STAGE_DAYS.length - 1)
  })

  it('never goes back after a slip', () => {
    // 3.1 days in, then a slip at 20:00 takes back that day's time before it.
    const quit = new Date(2026, 11, 1, 18, 0)
    const slip = new Date(2026, 11, 4, 20, 0)
    const after = new Date(2026, 11, 4, 20, 5)
    const input = { quitDate: quit.toISOString(), slipDates: [slip.toISOString()], now: after }
    const total = computeQuitStats(input).totalVapeFreeMs / MS_PER_DAY
    expect(total).toBeGreaterThanOrEqual(CLOUD_STAGE_DAYS[1])
    expect(cloudStageIndex(total)).toBe(1)
  })
})

describe('STEPS', () => {
  it('covers days 1-7 once, each with a checked, live-quoted source', () => {
    expect(STEPS.map((s) => s.day)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length)
    for (const s of STEPS) {
      expect(s.sourceUrl).toMatch(/^https:\/\//)
      expect(s.quote.length).toBeGreaterThan(10)
      expect(s.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(s.short.split(/\s+/).length).toBeLessThanOrEqual(8)
    }
  })

  it('makes no timing or health claims', () => {
    const text = STEPS.map((s) => `${s.title} ${s.body} ${s.short}`.toLowerCase()).join(' ')
    expect(text).not.toMatch(/\d+\s*(minute|min|hour|day|week)s?\b|withdrawal|heal|lung|percent|%/)
  })

  it('finds a step by day and rotates the push tip', () => {
    expect(stepForDay(1)?.id).toBe(STEPS[0].id)
    expect(stepForDay(8)).toBeUndefined()
    expect(shortTipForDay(8)).toBe(STEPS[0].short)
    expect(shortTipForDay(0)).toBe(STEPS[0].short)
  })
})

describe('commitToTomorrowKey', () => {
  it('is the next day in the evening, and the day just begun after midnight', () => {
    expect(commitToTomorrowKey(new Date(2026, 11, 3, 22, 0))).toBe('2026-12-04')
    expect(commitToTomorrowKey(new Date(2026, 11, 4, 0, 30))).toBe('2026-12-04')
    expect(commitToTomorrowKey(new Date(2026, 11, 4, 4, 0))).toBe('2026-12-05')
  })
})
