import { describe, expect, it, vi } from 'vitest'
import { CRAVING_TRIGGERS, TACTICS, TACTIC_ACTION, tacticChip } from '@/store/logsStore'
import {
  onboardingPlanTriggers,
  onboardingPlans,
  planPrompt,
  planSentence,
  sanitizePlans,
  tacticForTrigger,
  withPlan,
} from '@/utils/plans'

// The logs store module persists to AsyncStorage; stub the native modules.
vi.mock('expo-crypto', () => ({ randomUUID: () => 'test-id' }))
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(), removeItem: vi.fn() },
}))

describe('if-then plans', () => {
  it('reads as one sentence for every trigger and tactic', () => {
    for (const t of CRAVING_TRIGGERS) {
      for (const a of TACTICS) {
        const s = planSentence(t.id, a)
        expect(s).toMatch(/^When .+, I'll [a-z].+\.$/)
        expect(s).not.toMatch(/ed\.$/) // an action, not the past-tense log label
      }
      expect(planPrompt(t.id)).toMatch(/^When .+, I'll…$/)
    }
    expect(planSentence('stress', 'A walk')).toBe("When stress hits, I'll take a walk.")
  })

  it('has an action for every tactic and a moment for every trigger', () => {
    for (const a of TACTICS) expect(TACTIC_ACTION[a].length).toBeGreaterThan(3)
    for (const t of CRAVING_TRIGGERS) expect(t.moment.length).toBeGreaterThan(3)
    expect(tacticChip('A walk')).toBe('Take a walk')
  })

  it('keeps only known trigger and tactic pairs from storage', () => {
    expect(sanitizePlans(undefined)).toEqual({})
    expect(sanitizePlans('x')).toEqual({})
    expect(
      sanitizePlans({ stress: 'A walk', gone: 'A walk', alcohol: 'Juggling', waking: 'Breathing' }),
    ).toEqual({ stress: 'A walk', waking: 'Breathing' })
  })

  it('sets and removes one plan without touching the rest', () => {
    const a = withPlan({}, 'stress', 'A walk')
    const b = withPlan(a, 'alcohol', 'Cold water')
    expect(b).toEqual({ stress: 'A walk', alcohol: 'Cold water' })
    expect(withPlan(b, 'stress', null)).toEqual({ alcohol: 'Cold water' })
    expect(a).toEqual({ stress: 'A walk' })
  })
})

describe('tacticForTrigger', () => {
  it('pre-selects the plan when nothing is picked', () => {
    expect(tacticForTrigger(null, false, 'A walk')).toEqual({ tactic: 'A walk', fromPlan: true })
    expect(tacticForTrigger(null, false, undefined)).toEqual({ tactic: null, fromPlan: false })
  })

  it('a plan-picked tactic follows the new trigger, or clears', () => {
    expect(tacticForTrigger('A walk', true, 'Cold water')).toEqual({
      tactic: 'Cold water',
      fromPlan: true,
    })
    expect(tacticForTrigger('A walk', true, undefined)).toEqual({ tactic: null, fromPlan: false })
  })

  it('never overrides a tactic the user tapped', () => {
    expect(tacticForTrigger('Breathing', false, 'A walk')).toEqual({
      tactic: 'Breathing',
      fromPlan: false,
    })
  })
})

describe('onboarding plans', () => {
  it('gives a plan row to the first three picks, never to "other"', () => {
    expect(onboardingPlanTriggers(['other', 'stress', 'alcohol', 'boredom', 'social'])).toEqual([
      'stress',
      'alcohol',
      'boredom',
    ])
    expect(onboardingPlanTriggers([])).toEqual([])
  })

  it('keeps only the plans the triggers screen shows', () => {
    // Stress was planned, un-picked, then picked again after three others:
    // it has no plan row now, so its old plan is neither pledged nor saved.
    expect(
      onboardingPlans(['alcohol', 'boredom', 'social', 'stress'], {
        stress: 'A walk',
        alcohol: 'Cold water',
      }),
    ).toEqual({ alcohol: 'Cold water' })
    expect(onboardingPlans(['stress'], {})).toEqual({})
  })
})
