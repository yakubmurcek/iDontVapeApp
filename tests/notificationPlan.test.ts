import { describe, expect, it } from 'vitest'
import { STEPS } from '../constants/steps'
import type { RiskWindow } from '../store/onboardingStore'
import {
  DAILY_CAP,
  HORIZON_DAYS,
  RISK_BODY_MAX_WORDS,
  type PlanInput,
  planNotifications,
  pushDeadline,
  riskWindowBody,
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
    expect(closes[0].fireAt).toEqual(new Date(2026, 11, 1, 20, 0))
    expect(closes[0].data.screen).toBe('checkin')
    const last = closes[closes.length - 1].fireAt.getTime()
    expect(last).toBeLessThan(onboarded.getTime() + HORIZON_DAYS * 24 * HOUR)
  })

  it('skips tonight once today is closed', () => {
    const closes = ofType(planNotifications(input({ closedToday: true })), 'checkInReminder')
    expect(localDateKey(closes[0].fireAt)).toBe('2026-12-02')
  })

  it('pushes the morning of day 2, to Today', () => {
    const [dayTwo] = ofType(planNotifications(input()), 'dayTwo')
    expect(dayTwo.fireAt).toEqual(new Date(2026, 11, 2, 8, 30))
    expect(dayTwo.data.screen).toBe('index')
  })

  it('carries the day’s step in the risk-window push, routed to SOS', () => {
    const plan = planNotifications(input())
    const [first] = ofType(plan, 'riskWindow')
    expect(first.fireAt).toEqual(new Date(2026, 11, 1, 17, 30))
    expect(first.body).toBe(`Try this: ${STEPS[0].short}`)
    expect(first.data.screen).toBe('sos')
  })

  it('floors a morning heads-up at 6am', () => {
    const morning: RiskWindow = { label: 'Morning', start: 5, end: 11 }
    const plan = planNotifications(input({ riskWindow: morning }))
    for (const n of ofType(plan, 'riskWindow')) {
      expect(n.fireAt.getHours()).toBe(6)
      expect(n.fireAt.getMinutes()).toBe(0)
    }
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
    expect(notice.title).toMatch(/one free day left/i)

    const lateStart = new Date(2026, 11, 1, 23, 30)
    const [moved] = ofType(
      planNotifications(
        input({
          now: lateStart,
          runStart: lateStart,
          onboardedAt: lateStart.toISOString(),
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
      expect(body).toBe(`Try this: ${s.short}`)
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
