import { describe, expect, it } from 'vitest'
import {
  aimAt,
  FIDGETS,
  fidgetDelay,
  fxFor,
  type FxKind,
  pickFidget,
  underCeiling,
} from '../utils/cloudLife'

/** A fixed list of "random" numbers, repeated. */
const rolls = (...n: number[]) => {
  let i = 0
  return () => n[i++ % n.length]
}

describe('fidgets', () => {
  it('never repeat the last one, whatever the roll', () => {
    for (const last of FIDGETS) {
      for (let r = 0; r < 1; r += 0.05) expect(pickFidget(last, () => r)).not.toBe(last)
      expect(pickFidget(last, () => 0.999999)).not.toBe(last)
    }
  })

  it('can all come up', () => {
    const seen = new Set<string>()
    for (let r = 0; r < 1; r += 0.05) seen.add(pickFidget(null, () => r))
    expect(seen.size).toBe(FIDGETS.length)
  })

  it('blow nothing where there is no room', () => {
    for (let r = 0; r < 1; r += 0.05) expect(pickFidget(null, () => r, true)).not.toBe('blow')
  })

  it('leave quiet time between them', () => {
    expect(fidgetDelay(() => 0)).toBeGreaterThanOrEqual(5000)
    expect(fidgetDelay(() => 1)).toBeLessThanOrEqual(15000)
  })
})

describe('aimAt', () => {
  it('points at the touch, fully from far away', () => {
    expect(aimAt(400, 0)).toEqual({ x: 1, y: 0 })
    expect(aimAt(0, -400)).toEqual({ x: 0, y: -1 })
    const near = aimAt(30, 0)
    expect(near.x).toBeGreaterThan(0)
    expect(near.x).toBeLessThan(0.5)
  })

  it('looks straight ahead for a touch on its face or a broken one', () => {
    expect(aimAt(0, 0)).toEqual({ x: 0, y: 0 })
    expect(aimAt(Number.NaN, 5)).toEqual({ x: 0, y: 0 })
  })
})

describe('fxFor', () => {
  const kinds: FxKind[] = ['puff', 'blow', 'heart', 'spark', 'z']

  it('gives as many as asked, all of them finite and visible', () => {
    for (const kind of kinds) {
      const all = fxFor(kind, 6, rolls(0, 0.3, 0.7, 0.99))
      expect(all).toHaveLength(6)
      for (const f of all) {
        for (const n of [f.x, f.y, f.dx, f.dy, f.turn]) expect(Number.isFinite(n)).toBe(true)
        expect(f.size).toBeGreaterThan(0.05)
        expect(f.ms).toBeGreaterThan(300)
      }
    }
  })

  it('stays under the ceiling of a snug cloud', () => {
    for (const kind of ['heart', 'spark'] as const) {
      const free = fxFor(kind, 10, rolls(0, 0.3, 0.7, 0.99))
      expect(Math.min(...free.map((f) => f.y + f.dy - f.size / 2))).toBeLessThan(-0.15)
      for (const f of free) {
        const g = underCeiling(f)
        expect(g.y + g.dy - g.size / 2).toBeGreaterThanOrEqual(-0.1 - 1e-9)
        // Stops short, but is never pushed down by it.
        expect(g.dy).toBeLessThanOrEqual(Math.max(0, f.dy))
      }
    }
  })

  it('blows to the side it is told', () => {
    expect(fxFor('blow', 1, () => 0.5, 1)[0].dx).toBeGreaterThan(0)
    expect(fxFor('blow', 1, () => 0.5, -1)[0].dx).toBeLessThan(0)
  })

  it('sends hearts and z up', () => {
    for (const kind of ['heart', 'z'] as const) {
      for (const f of fxFor(kind, 5, Math.random)) expect(f.dy).toBeLessThan(0)
    }
  })
})
