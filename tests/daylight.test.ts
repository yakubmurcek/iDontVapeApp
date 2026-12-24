/** The sky follows the clock, the season and the hemisphere without asking for a location. */
import { afterEach, describe, expect, it } from 'vitest'
import { lightAt, moonPath, moonPhase, sunTimes } from '../utils/daylight'

const TZ = process.env.TZ
afterEach(() => {
  if (TZ === undefined) delete process.env.TZ
  else process.env.TZ = TZ
})
const at = (zone: string, month: number, day: number, hour: number, minute = 0) => {
  process.env.TZ = zone
  return new Date(2026, month - 1, day, hour, minute)
}

describe('sunTimes', () => {
  it('is within 25 minutes of the real sun in Prague', () => {
    const real = [
      [12, 21, 7.97, 16.03],
      [3, 20, 6.08, 18.2],
      [6, 21, 4.88, 21.23],
    ] as const
    for (const [month, day, rise, set] of real) {
      const s = sunTimes(at('Europe/Prague', month, day, 12))
      expect(Math.abs(s.rise - rise)).toBeLessThan(25 / 60)
      expect(Math.abs(s.set - set)).toBeLessThan(25 / 60)
    }
  })
  it('turns the seasons round in the south', () => {
    const sydney = sunTimes(at('Australia/Sydney', 12, 21, 12))
    expect(sydney.set - sydney.rise).toBeGreaterThan(13)
  })
  it('never turns the seasons the wrong way where the clocks do not change', () => {
    for (const zone of ['America/Sao_Paulo', 'Africa/Johannesburg', 'Asia/Kolkata']) {
      const s = sunTimes(at(zone, 12, 21, 12))
      expect(s.set - s.rise).toBeCloseTo(12.2)
    }
  })
})

describe('lightAt', () => {
  it('goes night, dawn, day, dusk, night', () => {
    const lights = [3, 7.75, 12, 15.5, 19, 23].map((h) =>
      lightAt(at('Europe/Prague', 12, 24, Math.floor(h), (h % 1) * 60)),
    )
    expect(lights).toEqual(['night', 'dawn', 'day', 'dusk', 'night', 'night'])
  })
  it('is still light at eight on a summer evening', () => {
    expect(lightAt(at('Europe/Prague', 6, 24, 19, 30))).toBe('day')
    expect(lightAt(at('Europe/Prague', 6, 24, 20, 30))).toBe('dusk')
  })
})

describe('the moon', () => {
  it('is full and new when the real one is', () => {
    // Full 2026-12-24 01:28 UTC, new 2026-12-09 00:52 UTC.
    expect(moonPhase(new Date('2026-12-24T01:28:00Z'))).toBeCloseTo(0.5, 1)
    const fresh = moonPhase(new Date('2026-12-09T00:52:00Z'))
    expect(Math.min(fresh, 1 - fresh)).toBeLessThan(0.03)
  })
  it('is lit on the right while it grows, on the left while it shrinks', () => {
    expect(moonPath(0.1, 10)).toBe('M0 -10A10 10 0 0 1 0 10A8.09 10 0 0 0 0 -10Z')
    expect(moonPath(0.4, 10)).toBe('M0 -10A10 10 0 0 1 0 10A8.09 10 0 0 1 0 -10Z')
    expect(moonPath(0.9, 10)).toBe('M0 -10A10 10 0 0 0 0 10A8.09 10 0 0 1 0 -10Z')
  })
})
