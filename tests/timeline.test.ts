import { describe, expect, it } from 'vitest'
import { TIMELINE, currentStage, formatStageTime, nextStage } from '../constants/timeline'

describe('TIMELINE', () => {
  it('is in time order with unique ids and a source on every stage', () => {
    const hours = TIMELINE.map((s) => s.hours)
    expect([...hours].sort((a, b) => a - b)).toEqual(hours)
    expect(new Set(TIMELINE.map((s) => s.id)).size).toBe(TIMELINE.length)
    for (const s of TIMELINE) {
      expect(s.sourceUrl).toMatch(/^https:\/\//)
      expect(s.quote.length).toBeGreaterThan(10)
    }
  })

  it('carries no smoking-only claims', () => {
    const text = TIMELINE.map((s) => `${s.title} ${s.body}`.toLowerCase()).join(' ')
    expect(text).not.toMatch(/carbon monoxide|lung cancer|tar\b/)
  })
})

describe('currentStage / nextStage', () => {
  it('finds the stage reached and the one ahead', () => {
    expect(currentStage(0)).toBeUndefined()
    expect(nextStage(0)?.id).toBe(TIMELINE[0].id)
    expect(currentStage(50)?.id).toBe('withdrawalPeak')
    expect(nextStage(50)?.id).toBe('cotinineClearing')
    expect(nextStage(100000)).toBeUndefined()
  })
})

describe('formatStageTime', () => {
  it('reads naturally', () => {
    expect(formatStageTime(0.5)).toBe('30 min')
    expect(formatStageTime(1)).toBe('1 hour')
    expect(formatStageTime(3)).toBe('3 hours')
    expect(formatStageTime(48)).toBe('2 days')
    expect(formatStageTime(504)).toBe('3 weeks')
    expect(formatStageTime(8760)).toBe('1 year')
  })
})
