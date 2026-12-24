/** The cloud rides the wave that is drawn: up with the breath in, down with the breath out. */
import { describe, expect, it } from 'vitest'
import {
  BREATH_IN_S,
  BREATH_S,
  breathFill,
  breathPhase,
  breathingIn,
  surfacePath,
  surfaceSlope,
  surfaceTilt,
  surfaceY,
} from '../utils/swell'

describe('breath and wave', () => {
  it('is in the trough as a breath starts and on the crest when it is full', () => {
    for (const n of [0, 1, 7]) {
      expect(breathFill(breathPhase(n * BREATH_S))).toBeCloseTo(0)
      expect(breathFill(breathPhase(n * BREATH_S + BREATH_IN_S))).toBeCloseTo(1)
    }
  })
  it('never runs backwards', () => {
    for (let t = -2; t < 22; t += 0.05)
      expect(breathPhase(t + 0.05)).toBeGreaterThan(breathPhase(t))
  })
  it('says in while the water rises and out while it falls', () => {
    expect(breathingIn(-0.5)).toBe(false)
    for (let t = 0.1; t < 20; t += 0.2) {
      const rising = surfaceY(breathPhase(t + 0.01), 10) < surfaceY(breathPhase(t), 10)
      const near = Math.min(t % BREATH_S, Math.abs((t % BREATH_S) - BREATH_IN_S)) < 0.05
      if (!near) expect(breathingIn(t)).toBe(rising)
    }
  })
  it('has the true slope, and is flat on the crest', () => {
    for (let p = 0; p < 6.3; p += 0.3) {
      const measured = (surfaceY(p + 1e-4, 10) - surfaceY(p - 1e-4, 10)) / 2e-4
      expect(surfaceSlope(p, 10)).toBeCloseTo(measured, 3)
    }
    expect(surfaceTilt(Math.PI, 17, 500)).toBeCloseTo(0)
    expect(surfaceTilt(Math.PI / 2, 17, 500)).toBeLessThan(0)
  })
  it('draws the path through the surface the cloud sits on', () => {
    const path = surfacePath(480, 480, 17, 20)
    const ends = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=C|$)/g)].map((m) => [+m[1], +m[2]])
    expect(ends).toHaveLength(17)
    for (const [x, y] of ends) expect(y).toBeCloseTo(20 + surfaceY((2 * Math.PI * x) / 480, 17), 1)
  })
})
