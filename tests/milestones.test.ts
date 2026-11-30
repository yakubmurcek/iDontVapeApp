import { describe, expect, it } from 'vitest'
import { CRAVING_MILESTONES, DAY_MILESTONES, nextMilestone, nextRoundAmount } from '../utils/quit'

describe('nextMilestone', () => {
  it('returns the first step above the value', () => {
    expect(nextMilestone(0, DAY_MILESTONES)).toBe(1)
    expect(nextMilestone(12, DAY_MILESTONES)).toBe(14)
    expect(nextMilestone(14, DAY_MILESTONES)).toBe(21)
    expect(nextMilestone(1, CRAVING_MILESTONES)).toBe(3)
  })

  it('keeps going past the last step', () => {
    expect(nextMilestone(365, DAY_MILESTONES)).toBe(730)
    expect(nextMilestone(800, DAY_MILESTONES)).toBe(1095)
  })
})

describe('nextRoundAmount', () => {
  it('steps 1-2-5 per magnitude', () => {
    expect(nextRoundAmount(0)).toBe(10)
    expect(nextRoundAmount(3)).toBe(5)
    expect(nextRoundAmount(48)).toBe(50)
    expect(nextRoundAmount(50)).toBe(100)
    expect(nextRoundAmount(834)).toBe(1000)
    expect(nextRoundAmount(1000)).toBe(2000)
  })
})
