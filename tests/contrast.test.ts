/** Words stay readable (WCAG AA) in every light: on the sky, on cloud and on glass. */
import { AIR } from '../constants/Air'
import { Colors, Night } from '../constants/Colors'
import { PALETTES } from '../constants/Palettes'
import { SKIES } from '../constants/Skies'
import type { Light } from '../utils/daylight'
import { describe, expect, it, vi } from 'vitest'

vi.mock('react-native', () => ({ Platform: { select: (o: { default: unknown }) => o.default } }))

type Rgb = number[]
/** `#rrggbb` or `rgba()`, laid over `bg`. */
const over = (color: string, bg: Rgb = [0, 0, 0]): Rgb => {
  if (color.startsWith('#')) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number)
  return [r, g, b].map((c, i) => c * a + bg[i] * (1 - a))
}
const mix = (a: Rgb, b: Rgb, t: number) => a.map((c, i) => c + (b[i] - c) * t)
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (text: string, bg: Rgb) => {
  const [a, b] = [luminance(over(text, bg)), luminance(bg)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const LIGHTS = Object.keys(AIR) as Light[]
/** The two ends of what scripts/make-cloudscape.py paints: its shade and its lit edge. */
const CLOUD: Record<Light, [string, string]> = {
  dawn: ['#D8AECB', '#FFE2CE'],
  day: ['#B4CFF0', '#FFFFFF'],
  dusk: ['#9C8FD0', '#FFC4D6'],
  night: ['#1A2454', '#96A6E0'],
}
/** The hardest part of a card to read on: clearest by day, milkiest at night (Glass.tsx, MILK). */
const MILK = { bright: 'rgba(255,255,255,0.58)', dark: 'rgba(190,202,255,0.18)' }
/** Under the milk at night (Glass.tsx, styles.ink). */
const NIGHT_INK = 'rgba(14,20,62,0.3)'

describe('text contrast', () => {
  for (const light of LIGHTS) {
    const p = PALETTES[light]
    const air = AIR[light]
    const clouds = (sky: Rgb) => CLOUD[light].map((c) => mix(sky, over(c), air.clouds))
    const words = [p.text, p.textMuted, p.textFaint, p.accent, p.success, p.warm, p.pink]

    it(`holds inside the cloud, ${light}`, () => {
      for (const stop of [...air.inside, air.deep]) {
        const sky = over(stop)
        for (const bg of [sky, ...clouds(sky)])
          for (const text of [...words, p.danger])
            expect(contrast(text, bg), `${text} on ${stop}`).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`holds on glass, ${light}`, () => {
      const skies = [...air.inside, air.open[2], air.open[3]].map((s) => over(s))
      for (const sky of skies)
        for (const behind of [sky, ...clouds(sky)]) {
          const glass = p.dark
            ? over(MILK.dark, over(NIGHT_INK, behind))
            : over(MILK.bright, behind)
          for (const text of words)
            expect(contrast(text, glass), `${text} on glass`).toBeGreaterThanOrEqual(4.5)
        }
    })

    it(`holds on small sheets and filled buttons, ${light}`, () => {
      for (const text of words)
        expect(contrast(text, over(p.sheet)), `${text} on sheet`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.onLilac, over(p.accent))).toBeGreaterThanOrEqual(4.5)
    })

    it(`holds under the open sky, ${light}`, () => {
      const [a, b, c] = air.open.map((s) => over(s))
      // The small words over the count, and the name on the welcome (a third down).
      for (const bg of [a, b, mix(b, c, 0.375)])
        expect(contrast(Night.text, bg)).toBeGreaterThanOrEqual(4.5)
      // The welcome's big title.
      expect(contrast(Night.text, mix(b, c, 0.7))).toBeGreaterThanOrEqual(3)
    })
  }

  it('holds on the plain night sky of the paywall and the share picture', () => {
    for (const c of Object.values(SKIES)) {
      const stops = [c.top, c.sky, c.low, c.ground, c.bottom, c.deep].map((s) => over(s))
      // The middle of each glow, over the sky it lies on (components/ui/NightSky.tsx).
      const glows = [c.ground, c.sky, c.bottom].map((s, i) =>
        mix(over(s), over(c.glows[i].color), c.glows[i].opacity),
      )
      for (const stop of [...stops, ...glows])
        for (const bg of [stop, over(Colors.surface, stop)])
          for (const text of [Colors.textFaint, Colors.textMuted])
            expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
