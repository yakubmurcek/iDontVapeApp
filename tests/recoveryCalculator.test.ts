import { describe, expect, it } from 'vitest'
import { calculateInitialDamage, calculateSystemIntegrity } from '@/utils/recoveryCalculator'

// Mirrors the clamp constants in recoveryCalculator.ts.
const MIN_DAMAGE = 0.15
const MAX_DAMAGE = 0.85
const MAX_RECOVERY_HOURS = 8760 // 1 year
const MAX_RECOVERABLE_FRACTION = 0.8

describe('calculateInitialDamage', () => {
  it('clamps zero usage up to the minimum damage floor', () => {
    expect(calculateInitialDamage(0, 0, 0)).toBeCloseTo(MIN_DAMAGE, 5)
  })

  it('clamps maximal usage to the damage ceiling', () => {
    expect(calculateInitialDamage(120, 50, 500)).toBeCloseTo(MAX_DAMAGE, 5)
  })

  it('treats usage beyond the cap the same as the cap', () => {
    expect(calculateInitialDamage(1000, 500, 5000)).toBeCloseTo(
      calculateInitialDamage(120, 50, 500),
      5,
    )
  })

  it('always returns a value within the clamp range', () => {
    const samples: [number, number, number][] = [
      [3, 5, 20],
      [24, 20, 100],
      [60, 35, 250],
      [240, 60, 800],
    ]
    for (const [months, nic, puffs] of samples) {
      const d = calculateInitialDamage(months, nic, puffs)
      expect(d).toBeGreaterThanOrEqual(MIN_DAMAGE)
      expect(d).toBeLessThanOrEqual(MAX_DAMAGE)
    }
  })

  it('increases with longer vaping duration (holding other factors fixed)', () => {
    const less = calculateInitialDamage(24, 20, 100)
    const more = calculateInitialDamage(60, 20, 100)
    expect(more).toBeGreaterThan(less)
  })
})

describe('calculateSystemIntegrity', () => {
  it('equals the inverse of initial damage at the moment of quitting', () => {
    expect(calculateSystemIntegrity(0.85, 0)).toBeCloseTo(0.15, 5)
    expect(calculateSystemIntegrity(0.5, 0)).toBeCloseTo(0.5, 5)
  })

  it('treats non-positive elapsed time as no recovery', () => {
    expect(calculateSystemIntegrity(0.5, -100)).toBeCloseTo(0.5, 5)
  })

  it('caps recovery at the max recoverable fraction after a year', () => {
    // At/after MAX_RECOVERY_HOURS only MAX_RECOVERABLE_FRACTION of damage is healed.
    const expected = 1 - 0.85 * (1 - MAX_RECOVERABLE_FRACTION)
    expect(calculateSystemIntegrity(0.85, MAX_RECOVERY_HOURS)).toBeCloseTo(expected, 5)
    expect(calculateSystemIntegrity(0.85, MAX_RECOVERY_HOURS * 10)).toBeCloseTo(expected, 5)
  })

  it('increases monotonically as time passes', () => {
    const day = calculateSystemIntegrity(0.85, 24)
    const month = calculateSystemIntegrity(0.85, 720)
    const year = calculateSystemIntegrity(0.85, MAX_RECOVERY_HOURS)
    expect(month).toBeGreaterThan(day)
    expect(year).toBeGreaterThan(month)
  })

  it('always stays within [0, 1]', () => {
    for (const damage of [0.15, 0.5, 0.85]) {
      for (const hours of [-50, 0, 1, 500, 5000, MAX_RECOVERY_HOURS, 100000]) {
        const i = calculateSystemIntegrity(damage, hours)
        expect(i).toBeGreaterThanOrEqual(0)
        expect(i).toBeLessThanOrEqual(1)
      }
    }
  })

  it('yields lower integrity for higher initial damage at the same time', () => {
    expect(calculateSystemIntegrity(0.85, 500)).toBeLessThan(calculateSystemIntegrity(0.3, 500))
  })
})
