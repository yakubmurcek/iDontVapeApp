import { describe, expect, it } from 'vitest'
import { STEPS } from '../constants/steps'
import type { RiskWindow } from '../store/onboardingStore'
import type { VapingLog } from '../store/logsStore'
import {
  ALWAYS_RISK_FIRST_DAYS,
  CALM_STREAK_DAYS,
  CHECK_IN_OFFSETS_MIN,
  DAILY_CAP,
  RISK_LEAD_MIN,
  calmStreak,
  localDayIndex,
  HORIZON_DAYS,
  RISK_BODY_MAX_WORDS,
  type PlanInput,
  planNotifications,
  pushDeadline,
  riskWindowBody,
  DAY_THEMES,
  HEAD_START_THEMES,
  PUSH_TITLE_MAX,
  PUSH_BODY_MAX,
} from '../utils/notificationPlan'
import { localDateKey } from '../utils/quit'

const HOUR = 3600 * 1000
const evening: RiskWindow = { label: 'Evening', start: 18, end: 22 }

// Onboarded (and quit) at 14:00 local on 1 Dec; "now" is that moment.
const onboarded = new Date(2026, 11, 1, 14, 0)

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    now: onboarded,
    runStart: onboarded,
    onboardedAt: onboarded.toISOString(),
    programStartedAt: onboarded.toISOString(),
    quitDate: onboarded.toISOString(),
    reminderTime: '20:00',
    riskWindow: evening,
    until: null,
    closedToday: false,
    ...overrides,
  }
}

const ofType = (plan: ReturnType<typeof planNotifications>, type: string) =>
  plan.filter((n) => n.type === type)

describe('planNotifications', () => {
  it('is empty before onboarding', () => {
    expect(planNotifications(input({ runStart: null }))).toEqual([])
  })

  it('never puts more than two pushes on one local day', () => {
    const plan = planNotifications(input())
    const perDay = new Map<string, number>()
    for (const n of plan) {
      const key = localDateKey(n.fireAt)
      perDay.set(key, (perDay.get(key) ?? 0) + 1)
    }
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(DAILY_CAP)
  })

  it('counts pushes already sent today toward the cap', () => {
    // The 8:30 day-2 push went out and its tap opened the app at 9:00.
    const now = new Date(2026, 11, 2, 9, 0)
    const plan = planNotifications(input({ now, sentAt: [new Date(2026, 11, 2, 8, 30)] }))
    const today = plan.filter((n) => localDateKey(n.fireAt) === localDateKey(now))
    expect(today.map((n) => n.type)).toEqual(['checkInReminder'])
  })

  it('keeps the cap across re-plans on every open, for every day', () => {
    // Re-plan every 30 minutes for 9 days, as if the app were opened that
    // often; whatever came due between opens counts as sent.
    const sent: Date[] = []
    let pending: ReturnType<typeof planNotifications> = []
    for (let t = onboarded.getTime(); t < onboarded.getTime() + 9 * 24 * HOUR; t += HOUR / 2) {
      const now = new Date(t)
      sent.push(...pending.filter((n) => n.fireAt.getTime() <= t).map((n) => n.fireAt))
      pending = planNotifications(input({ now, sentAt: sent, until: null }))
    }
    const perDay = new Map<string, number>()
    for (const at of sent) perDay.set(localDateKey(at), (perDay.get(localDateKey(at)) ?? 0) + 1)
    expect(perDay.size).toBeGreaterThan(5)
    expect(Math.max(...perDay.values())).toBeLessThanOrEqual(DAILY_CAP)
  })

  it('stays within the 64 pending notifications iOS keeps', () => {
    expect(planNotifications(input()).length).toBeLessThan(64)
  })

  it('closes the day every evening for a week, routed to the check-in, then stops', () => {
    const closes = ofType(planNotifications(input()), 'checkInReminder')
    expect(closes.length).toBeGreaterThanOrEqual(HORIZON_DAYS - 1)
    const first = closes[0].fireAt
    expect(localDateKey(first)).toBe('2026-12-01')
    expect(first.getHours()).toBe(20)
    expect(CHECK_IN_OFFSETS_MIN).toContain(first.getMinutes())
    expect(closes[0].data.screen).toBe('checkin')
    const last = closes[closes.length - 1].fireAt.getTime()
    expect(last).toBeLessThan(onboarded.getTime() + HORIZON_DAYS * 24 * HOUR)
  })

  it('skips tonight once today is closed', () => {
    const closes = ofType(planNotifications(input({ closedToday: true })), 'checkInReminder')
    expect(localDateKey(closes[0].fireAt)).toBe('2026-12-02')
  })

  it('pushes the morning of day 2, to Today, when there is no craving time', () => {
    const [dayTwo] = ofType(planNotifications(input({ riskWindow: null })), 'dayTwo')
    expect(dayTwo.fireAt).toEqual(new Date(2026, 11, 2, 8, 30))
    expect(dayTwo.data.screen).toBe('index')
  })

  it('gives day 2 the craving heads-up instead of the day-2 push', () => {
    const plan = planNotifications(input())
    expect(ofType(plan, 'dayTwo')).toHaveLength(0)
    expect(ofType(plan, 'riskWindow').map((n) => localDateKey(n.fireAt))).toContain('2026-12-02')
  })

  it('carries the day’s step in the risk-window push, routed to SOS', () => {
    const plan = planNotifications(input())
    const [first] = ofType(plan, 'riskWindow')
    const lead = (18 * 60 - (first.fireAt.getHours() * 60 + first.fireAt.getMinutes())) as number
    expect(localDateKey(first.fireAt)).toBe('2026-12-01')
    expect(RISK_LEAD_MIN as readonly number[]).toContain(lead)
    expect(first.title).toBe(DAY_THEMES[1].title)
    expect(first.body).toBe(DAY_THEMES[1].body)
    expect(first.data.screen).toBe('sos')
  })

  it('floors a morning heads-up at 6am', () => {
    const morning: RiskWindow = { label: 'Morning', start: 5, end: 11 }
    const plan = planNotifications(input({ riskWindow: morning }))
    for (const n of ofType(plan, 'riskWindow')) {
      expect(n.fireAt.getHours()).toBe(6)
      expect(CHECK_IN_OFFSETS_MIN).toContain(n.fireAt.getMinutes())
    }
  })

  it('never fires a daily push on the hour or half hour', () => {
    for (const reminderTime of ['18:00', '20:00', '22:00']) {
      for (const start of [5, 11, 14, 18, 22]) {
        const riskWindow: RiskWindow = { label: 'X', start, end: start + 2 }
        const plan = planNotifications(input({ reminderTime, riskWindow }))
        for (const n of plan.filter(
          (p) => p.type === 'checkInReminder' || p.type === 'riskWindow',
        )) {
          expect(n.fireAt.getMinutes() % 15).not.toBe(0)
        }
      }
    }
  })

  it('does not repeat the evening wording on back-to-back days', () => {
    const closes = ofType(planNotifications(input()), 'checkInReminder')
    for (let i = 1; i < closes.length; i++) {
      expect(closes[i].data.template).not.toBe(closes[i - 1].data.template)
      expect(closes[i].title).not.toBe(closes[i - 1].title)
    }
    // The cap can drop a heads-up on busy days; compare calendar neighbours only.
    const risks = ofType(planNotifications(input()), 'riskWindow')
    for (let i = 1; i < risks.length; i++) {
      if (localDayIndex(risks[i].fireAt) - localDayIndex(risks[i - 1].fireAt) !== 1) continue
      expect(risks[i].title).not.toBe(risks[i - 1].title)
    }
  })

  it('gives the same times and wording on a re-plan later the same day', () => {
    const a = planNotifications(input())
    const b = planNotifications(input({ now: new Date(onboarded.getTime() + HOUR) }))
    const key = (n: (typeof a)[number]) => `${n.type}|${n.fireAt.getTime()}|${n.title}`
    const bKeys = new Set(b.map(key))
    const daily = (n: (typeof a)[number]) => n.type === 'checkInReminder' || n.type === 'riskWindow'
    for (const n of a.filter((n) => daily(n) && n.fireAt.getTime() > onboarded.getTime() + HOUR)) {
      expect(bKeys).toContain(key(n))
    }
  })

  it('thins the craving heads-up to one day in three once calm, after the first two weeks', () => {
    const later = new Date(onboarded.getTime() + (ALWAYS_RISK_FIRST_DAYS + 1) * 24 * HOUR)
    const busy = ofType(planNotifications(input({ now: later, calmStreak: 0 })), 'riskWindow')
    const calm = ofType(
      planNotifications(input({ now: later, calmStreak: CALM_STREAK_DAYS })),
      'riskWindow',
    )
    expect(busy.length).toBeGreaterThanOrEqual(HORIZON_DAYS - 1)
    expect(calm.length).toBeGreaterThan(0)
    expect(calm.length).toBeLessThanOrEqual(3)
    for (const n of calm) expect(localDayIndex(n.fireAt) % 3).toBe(0)
  })

  it('thins only after day 14: day 14 keeps its heads-up, day 15 may not', () => {
    // now = day 13 at 14:00; the horizon covers days 13-19.
    const now = new Date(onboarded.getTime() + 12 * 24 * HOUR)
    const calm = ofType(planNotifications(input({ now, calmStreak: 10 })), 'riskWindow')
    const keys = new Set(calm.map((n) => localDateKey(n.fireAt)))
    expect(keys).toContain('2026-12-13')
    expect(keys).toContain('2026-12-14')
    for (const n of calm) {
      if (localDateKey(n.fireAt) > '2026-12-14') expect(localDayIndex(n.fireAt) % 3).toBe(0)
    }
  })

  it('keeps a late reminder on its own day', () => {
    const plan = planNotifications(input({ reminderTime: '23:50' }))
    for (const n of ofType(plan, 'checkInReminder')) {
      expect(n.fireAt.getHours()).toBe(23)
    }
  })

  it('gives every local day its own index, also across DST changes', () => {
    for (const [y, m] of [
      [2027, 2],
      [2027, 9],
    ]) {
      let prev = localDayIndex(new Date(y, m, 20, 12))
      for (let d = 21; d <= 31; d++) {
        const idx = localDayIndex(new Date(y, m, d, 12))
        expect(idx - prev).toBe(1)
        prev = idx
      }
    }
  })

  it('keeps the daily heads-up in the first two weeks even when calm', () => {
    const busy = ofType(planNotifications(input({ calmStreak: 0 })), 'riskWindow')
    const calm = ofType(planNotifications(input({ calmStreak: 10 })), 'riskWindow')
    expect(calm.map((n) => n.fireAt.getTime())).toEqual(busy.map((n) => n.fireAt.getTime()))
  })

  it('sends nothing at or after the end of the free window to a non-subscriber', () => {
    const until = new Date(onboarded.getTime() + 72 * HOUR)
    const plan = planNotifications(input({ until }))
    expect(plan.length).toBeGreaterThan(0)
    for (const n of plan) expect(n.fireAt.getTime()).toBeLessThan(until.getTime())
    expect(ofType(plan, 'reactivation')).toHaveLength(0)
  })

  it('sends nothing at all once the free window is over', () => {
    const later = new Date(onboarded.getTime() + 80 * HOUR)
    const until = new Date(onboarded.getTime() + 72 * HOUR)
    expect(planNotifications(input({ now: later, until }))).toEqual([])
  })

  it('tells a non-subscriber at hour 48 that one free day is left, in waking hours', () => {
    const until = new Date(onboarded.getTime() + 72 * HOUR)
    const [notice] = ofType(planNotifications(input({ until })), 'freeWindowEnding')
    expect(notice.fireAt).toEqual(new Date(2026, 11, 3, 14, 0))
    expect(notice.title).toBe('Free days end tomorrow')

    const lateStart = new Date(2026, 11, 1, 23, 30)
    const [moved] = ofType(
      planNotifications(
        input({
          now: lateStart,
          runStart: lateStart,
          onboardedAt: lateStart.toISOString(),
          programStartedAt: lateStart.toISOString(),
          until: new Date(lateStart.getTime() + 72 * HOUR),
        }),
      ),
      'freeWindowEnding',
    )
    expect(moved.fireAt.getHours()).toBe(21)
  })

  it('never sends the free-window notice to a subscriber', () => {
    expect(ofType(planNotifications(input({ until: null })), 'freeWindowEnding')).toHaveLength(0)
  })

  it('gives a subscriber the 7-day "still here" push and later stage pushes', () => {
    const plan = planNotifications(input())
    expect(ofType(plan, 'reactivation')).toHaveLength(1)
    const stages = ofType(plan, 'stage')
    expect(stages.length).toBeGreaterThan(0)
    for (const s of stages) expect(s.data.screen).toBe('progress')
  })

  it('pushes only future stages of a day or more', () => {
    const runStart = new Date(onboarded.getTime() - 50 * HOUR)
    const plan = planNotifications(input({ runStart, riskWindow: null }))
    for (const s of ofType(plan, 'stage')) {
      expect(s.fireAt.getTime()).toBeGreaterThan(onboarded.getTime())
    }
  })
})

describe('riskWindowBody', () => {
  it('is one step, within 20 words, for every step', () => {
    for (const s of STEPS) {
      const body = riskWindowBody(s.short)
      expect(body).toBe(s.short)
      expect(body.split(/\s+/).length).toBeLessThanOrEqual(RISK_BODY_MAX_WORDS)
    }
  })

  it('never moralises', () => {
    for (const s of STEPS) {
      // "I don't vape" is the app's voice (docs/psychology.md); a "don't" aimed
      // at the user is a command, and that is what this guards against.
      expect(riskWindowBody(s.short).toLowerCase()).not.toMatch(
        /\bshould\b|(?<!\bi )\bdon['’]t\b|remember why|ashamed|fail/,
      )
    }
  })
})

describe('privacy', () => {
  it('never puts the user’s reason in any push, even if a caller passes it', () => {
    const secret = 'For the baby we are expecting in May'
    // A subscriber with every push type live, over the whole horizon.
    const leaky = { ...input({ until: null }), motivation: secret } as PlanInput
    const plan = planNotifications(leaky)
    expect(plan.some((n) => n.type === 'riskWindow')).toBe(true)
    for (const n of plan) {
      const text = `${n.title} ${n.body} ${JSON.stringify(n.data)}`.toLowerCase()
      expect(text).not.toContain('baby')
      expect(text).not.toContain(secret.toLowerCase())
    }
  })
})

describe('pushDeadline', () => {
  const now = new Date(2026, 11, 2, 10, 0)

  it('has no deadline for a subscriber', () => {
    expect(pushDeadline(true, onboarded.toISOString(), now)).toBeNull()
  })

  it('ends at the free window for everyone else', () => {
    expect(pushDeadline(false, onboarded.toISOString(), now)).toEqual(
      new Date(onboarded.getTime() + 72 * HOUR),
    )
  })

  it('allows nothing when the window start is unknown', () => {
    expect(pushDeadline(false, null, now)).toEqual(now)
  })
})

describe('calmStreak', () => {
  const now = new Date(2026, 11, 10, 15, 0)
  const at = (day: number, hour = 21) => new Date(2026, 11, day, hour).toISOString()
  const checkIn = (day: number, cravings: 0 | 1 | 2 | 3): VapingLog => ({
    id: `c${day}`,
    timestamp: at(day),
    entryType: 'checkIn',
    cravings,
  })

  it('counts calm check-ins back from yesterday when today is not closed', () => {
    const logs = [checkIn(6, 2), checkIn(7, 0), checkIn(8, 0), checkIn(9, 0)]
    expect(calmStreak(logs, now)).toBe(3)
  })

  it('counts today when it is closed', () => {
    const logs = [checkIn(8, 0), checkIn(9, 0), checkIn(10, 0)]
    expect(calmStreak(logs, new Date(2026, 11, 10, 22))).toBe(3)
  })

  it('stops at a missing check-in or a day with an SOS craving', () => {
    expect(calmStreak([checkIn(7, 0), checkIn(9, 0)], now)).toBe(1)
    const sos: VapingLog = { id: 's', timestamp: at(9, 12), entryType: 'cravingResisted' }
    expect(calmStreak([checkIn(8, 0), checkIn(9, 0), sos], now)).toBe(0)
  })

  it('ends at once when a craving is ridden out today, before the check-in', () => {
    const sos: VapingLog = { id: 's', timestamp: at(10, 15), entryType: 'cravingResisted' }
    expect(calmStreak([checkIn(7, 0), checkIn(8, 0), checkIn(9, 0), sos], now)).toBe(0)
  })

  it('is 0 with no logs', () => {
    expect(calmStreak([], now)).toBe(0)
  })
})

describe('heads-up wording', () => {
  it('never says a morning window is still ahead (it starts before 6am)', () => {
    const morning: RiskWindow = { label: 'Morning', start: 5, end: 11 }
    for (const n of ofType(planNotifications(input({ riskWindow: morning })), 'riskWindow')) {
      expect(n.title).not.toMatch(/coming up|^Before/)
    }
  })

  it('says "late night" as a noun', () => {
    const late: RiskWindow = { label: 'Late-night', start: 22, end: 5 }
    const titles = ofType(planNotifications(input({ riskWindow: late })), 'riskWindow').map(
      (n) => n.title,
    )
    expect(titles.join(' ')).not.toMatch(/late-night is/)
  })

  it('the one-week push makes no hardest-week claim', () => {
    const plan = planNotifications(input({ now: new Date(2026, 11, 7, 12), riskWindow: null }))
    const [week] = ofType(plan, 'anniversary')
    expect(week.body).toBe('Seven days without a vape.')
    expect(week.body).not.toMatch(/hardest/i)
  })
})

describe('approved 14-day wording', () => {
  const twoWeeks = (riskWindow: RiskWindow | null) =>
    [0, 7].flatMap((d) =>
      planNotifications(
        input({ now: new Date(2026, 11, 1 + d, 9), riskWindow, sentAt: [] }),
      ).filter((n) => n.fireAt < new Date(2026, 11, 15)),
    )

  it('gives each themed day its theme, and other days the heads-up with the day’s tip', () => {
    const risk = twoWeeks(evening).filter((n) => n.type === 'riskWindow')
    for (let day = 1; day <= 14; day++) {
      const n = risk.find(
        (r) => localDateKey(r.fireAt) === localDateKey(new Date(2026, 10, 30 + day)),
      )
      expect(n, `day ${day}`).toBeDefined()
      const theme = DAY_THEMES[day]
      if (theme) {
        expect(n!.title).toBe(theme.title)
        expect(n!.body).toBe(theme.body)
        expect(n!.data.template).toBe(`day.${day}`)
        expect(n!.data.screen).toBe(theme.screen)
      } else {
        expect(n!.title).toBe('Evening cravings ahead?')
        expect(n!.body).toBe(STEPS[(day - 1) % STEPS.length].short)
        expect(n!.data.template).toBe('risk.0')
      }
    }
  })

  it('keeps every push in the first two weeks short', () => {
    const late: RiskWindow = { label: 'Late-night', start: 22, end: 5 }
    const all = [evening, late, null].flatMap((w) => twoWeeks(w))
    const long = all.filter(
      (n) =>
        n.title.length > PUSH_TITLE_MAX ||
        n.body.length > PUSH_BODY_MAX ||
        `${n.title} ${n.body}`.split(/\s+/).length > 12,
    )
    expect(long.map((n) => `${n.title} | ${n.body}`)).toEqual([])
    for (const t of Object.values(DAY_THEMES)) {
      expect(t.title.length).toBeLessThanOrEqual(PUSH_TITLE_MAX)
      expect(t.body.length).toBeLessThanOrEqual(PUSH_BODY_MAX)
    }
    for (const s of STEPS) expect(s.short.length).toBeLessThanOrEqual(PUSH_BODY_MAX)
  })

  it('never sends the day-2 theme twice when the day is closed early', () => {
    const plan = planNotifications(
      input({ now: new Date(2026, 11, 2, 7), closedToday: true, sentAt: [] }),
    )
    const day2 = plan.filter((n) => localDateKey(n.fireAt) === '2026-12-02')
    expect(day2.filter((n) => n.title === DAY_THEMES[2].title)).toHaveLength(1)
  })

  it('sends day 2’s theme in the morning to users with no craving time', () => {
    const [dayTwo] = ofType(planNotifications(input({ riskWindow: null })), 'dayTwo')
    expect(dayTwo.title).toBe(DAY_THEMES[2].title)
  })
})

describe('someone who stopped before installing the app', () => {
  const twoWeeks = (stoppedDaysAgo: number, riskWindow: RiskWindow | null = evening) => {
    const quit = new Date(2026, 11, 1 - stoppedDaysAgo, 9)
    return Array.from({ length: 14 }, (_, d) => new Date(2026, 11, 1 + d, 7)).flatMap((now) =>
      planNotifications(
        input({ now, runStart: quit, quitDate: quit.toISOString(), riskWindow }),
      ).filter((n) => localDateKey(n.fireAt) === localDateKey(now)),
    )
  }
  const text = (plan: ReturnType<typeof twoWeeks>) =>
    plan.map((n) => `${n.title} ${n.body}`).join('\n')

  it.each([1, 30])('gets no beginner day count (%i days ahead)', (ahead) => {
    for (const w of [evening, null]) {
      // Stage pushes count from the real stop date, so their day is right.
      const plan = twoWeeks(ahead, w).filter((n) => n.type !== 'stage')
      expect(text(plan)).not.toMatch(/your first day|one week in|week two|two weeks in|\bday \d/i)
    }
  })

  it('still gets a push for every theme, in the tailored words', () => {
    const titles = twoWeeks(30).map((n) => n.title)
    for (const day of Object.keys(DAY_THEMES).map(Number)) {
      expect(titles).toContain((HEAD_START_THEMES[day] ?? DAY_THEMES[day]).title)
    }
    expect(ofType(twoWeeks(30, null), 'dayTwo')[0].title).toBe(HEAD_START_THEMES[2].title)
  })

  it('gets no day count after moving the stop date later in Settings either', () => {
    const quit = new Date(2026, 11, 6, 9)
    const plan = Array.from({ length: 9 }, (_, d) => new Date(2026, 11, 6 + d, 10)).flatMap((now) =>
      planNotifications(
        input({ now, runStart: quit, quitDate: quit.toISOString(), riskWindow: evening }),
      ).filter((n) => localDateKey(n.fireAt) === localDateKey(now) && n.type !== 'stage'),
    )
    expect(text(plan)).toMatch(/Your first week here/)
    expect(text(plan)).not.toMatch(/one week in|week two|two weeks in|\bday \d/i)
  })

  it('no savings push without a weekly spend, for anyone', () => {
    for (const quitDate of [new Date(2026, 10, 1, 9), onboarded]) {
      const now = new Date(2026, 11, 14, 7)
      const on14 = (hasSpend: boolean) =>
        text(
          planNotifications(
            input({
              now,
              runStart: quitDate,
              quitDate: quitDate.toISOString(),
              riskWindow: evening,
              hasSpend,
            }),
          ),
        )
      expect(on14(true)).toMatch(/saved/)
      expect(on14(false)).not.toMatch(/saved/)
      expect(on14(false)).toMatch(/cravings ahead/)
    }
  })

  it('changes nothing for someone who stops on the day they install', () => {
    const plan = twoWeeks(0)
    expect(text(plan)).toMatch(/Your first day/)
    expect(text(plan)).toMatch(/Two weeks in/)
    for (const day of Object.keys(HEAD_START_THEMES).map(Number)) {
      expect(plan.map((n) => n.title)).not.toContain(HEAD_START_THEMES[day].title)
    }
  })

  it('keeps the tailored pushes as short as the approved ones', () => {
    for (const t of Object.values(HEAD_START_THEMES)) {
      expect(t.title.length).toBeLessThanOrEqual(PUSH_TITLE_MAX)
      expect(t.body.length).toBeLessThanOrEqual(PUSH_BODY_MAX)
      expect(`${t.title} ${t.body}`.split(/\s+/).length).toBeLessThanOrEqual(12)
    }
  })
})

describe('first two weeks (acceptance matrix)', () => {
  const morning: RiskWindow = { label: 'Morning', start: 5, end: 11 }
  type Case = { paid: boolean; win: RiskWindow; onboardHour: number; stopsAfterDay: number }
  const cases: Case[] = []
  for (const paid of [true, false])
    for (const win of [evening, morning])
      for (const onboardHour of [9, 14])
        for (const stopsAfterDay of [2, 99]) cases.push({ paid, win, onboardHour, stopsAfterDay })

  /** Fires every push of 14 days, re-planning at noon each day the user opens. */
  function simulate(c: Case) {
    const start = new Date(2026, 11, 1, c.onboardHour, 0)
    const until = c.paid ? null : pushDeadline(false, start.toISOString(), start)
    const fired: ReturnType<typeof planNotifications> = []
    let plan: ReturnType<typeof planNotifications> = []
    const planAt = (now: Date) =>
      planNotifications({
        now,
        runStart: start,
        onboardedAt: start.toISOString(),
        programStartedAt: start.toISOString(),
        reminderTime: '20:00',
        riskWindow: c.win,
        until,
        closedToday: false,
        sentAt: fired.map((n) => ({ at: n.fireAt, type: n.type })),
      })
    plan = planAt(start)
    for (let d = 0; d < 15; d++) {
      const noon = new Date(2026, 11, 1 + d, 12, 0)
      const dayEnd = new Date(2026, 11, 2 + d, 0, 0)
      const opens = d > 0 && d < c.stopsAfterDay
      if (opens) {
        fired.push(...plan.filter((n) => n.fireAt <= noon))
        plan = planAt(noon)
      }
      fired.push(...plan.filter((n) => n.fireAt <= dayEnd && !fired.includes(n)))
      plan = plan.filter((n) => n.fireAt > dayEnd)
    }
    return fired
  }

  const label = (c: Case) =>
    `${c.paid ? 'payer' : 'non-payer'}, ${c.win.label}, onboarded ${c.onboardHour}:00, ` +
    `${c.stopsAfterDay === 2 ? 'stops opening after day 2' : 'opens daily'}`

  for (const c of cases) {
    it(label(c), () => {
      const fired = simulate(c)
      const perDay = new Map<string, number>()
      for (const n of fired)
        perDay.set(localDateKey(n.fireAt), (perDay.get(localDateKey(n.fireAt)) ?? 0) + 1)
      expect(Math.max(...perDay.values())).toBeLessThanOrEqual(DAILY_CAP)
      expect(fired.some((n) => n.type === 'stage' && n.fireAt < new Date(2026, 11, 5))).toBe(false)

      const riskDays = new Set(ofType(fired, 'riskWindow').map((n) => localDateKey(n.fireAt)))
      const lastDay = c.paid ? (c.stopsAfterDay === 2 ? 7 : 14) : 3
      for (let d = 1; d <= lastDay; d++) {
        const key = localDateKey(new Date(2026, 11, d, 12))
        // Day 1: morning cravers' window has passed by onboarding; their
        // first heads-up is the next morning.
        if (d === 1 && c.win === morning) continue
        expect(riskDays.has(key), `craving heads-up on day ${d}`).toBe(true)
      }
      if (c.stopsAfterDay === 2 && c.paid) {
        expect(ofType(fired, 'inactivity').length).toBeGreaterThan(0)
      }
    })
  }
})
