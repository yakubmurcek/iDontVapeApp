/** Words stay readable (WCAG AA) in every light: on the sky, on cloud and on glass. */
import { AIR } from '../constants/Air'
import { Colors, Night } from '../constants/Colors'
import { GEMS } from '../constants/Gems'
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
/** The hardest part of a card to read on: clearest by day, milkiest at night (Glass.tsx, MILK). */
const MILK = { bright: 'rgba(255,255,255,0.42)', dark: 'rgba(200,210,255,0.12)' }
/** The brightest corner of a pane at night (GlassSheen.tsx). By day the sheen only helps. */
const SHEEN = 'rgba(255,255,255,0.08)'
/** Under bright glass that lies on the deep sky (Glass.tsx, styles.dense). */
const DENSE = 'rgba(255,255,255,0.5)'
/** Under the milk at night (Glass.tsx, styles.ink). */
const NIGHT_INK = 'rgba(14,20,62,0.46)'

describe('text contrast', () => {
  for (const light of LIGHTS) {
    const p = PALETTES[light]
    const air = AIR[light]
    const spots = (part: keyof typeof air.picture) => air.picture[part].map((c) => over(c))
    const words = [p.text, p.textMuted, p.textFaint, p.accent, p.success, p.warm, p.pink]

    it(`holds straight on the picture, ${light}`, () => {
      // Titles and hints lie on the misty sky; the rest lies over the sea of cloud.
      const [top, middle, foot] = air.veil
      const under = [
        ...spots('sky').map((c) => over(top, c)),
        ...spots('field').flatMap((c) => [over(middle, c), over(foot, c)]),
        over(air.deep),
        over(air.foot.sheet),
        over(air.foot.open),
      ]
      for (const bg of under)
        for (const text of [p.text, p.textMuted, p.textFaint])
          expect(contrast(text, bg), `${text} on ${bg.map(Math.round)}`).toBeGreaterThanOrEqual(4.5)
    })

    it(`holds on glass, ${light}`, () => {
      const pane = (bg: Rgb) =>
        p.dark ? over(SHEEN, over(MILK.dark, over(NIGHT_INK, bg))) : over(MILK.bright, bg)
      // Cards lie on the misty sea of cloud, and pass over its sky when Today is scrolled.
      const [top, middle, foot] = air.veil
      const behind = [
        ...spots('blurred').flatMap((c) => [over(middle, c), over(foot, c)]),
        ...spots('sky').map((c) => over(top, c)),
      ]
      for (const bg of behind)
        for (const text of words)
          expect(contrast(text, pane(bg)), `${text} on glass`).toBeGreaterThanOrEqual(4.5)
      // The savings pill and the welcome letter begin on the deep sky.
      const deep = over(air.open[1])
      for (const text of [p.text, p.textMuted])
        expect(
          contrast(text, pane(p.dark ? deep : over(DENSE, deep))),
          `${text} on dense glass`,
        ).toBeGreaterThanOrEqual(4.5)
    })

    it(`holds on small sheets and filled buttons, ${light}`, () => {
      for (const text of words)
        expect(contrast(text, over(p.sheet)), `${text} on sheet`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.onLilac, over(p.accent))).toBeGreaterThanOrEqual(4.5)
      // "I'm in" is a gem, from its highlight to its foot.
      for (const tone of GEMS[p.dark ? 'lilac' : 'violet'].slice(0, 3))
        expect(contrast(p.onLilac, over(tone)), `onLilac on ${tone}`).toBeGreaterThanOrEqual(4.5)
      for (const tone of GEMS.mint.slice(0, 3))
        expect(contrast(p.onAccent, over(tone)), `check on ${tone}`).toBeGreaterThanOrEqual(4.5)
    })

    it(`holds under the open sky, ${light}`, () => {
      // It stays solid to the end of the last white words (Sky.tsx, `solid`).
      for (const bg of air.open) expect(contrast(Night.text, over(bg))).toBeGreaterThanOrEqual(4.5)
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
