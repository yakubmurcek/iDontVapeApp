/** Small text stays readable (WCAG AA, 4.5:1) on every sky colour, bare and on a card. */
import { Colors, Night } from '../constants/Colors'
import { SKIES } from '../constants/Skies'
import { describe, expect, it, vi } from 'vitest'

vi.mock('react-native', () => ({ Platform: { select: (o: { default: unknown }) => o.default } }))

type Rgb = [number, number, number]
const hex = (s: string): Rgb => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as Rgb
const over = (rgba: string, bg: Rgb): Rgb => {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number)
  return [r, g, b].map((c, i) => c * a + bg[i] * (1 - a)) as Rgb
}
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const x = v / 255
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (text: string, bg: Rgb) =>
  (luminance(over(text, bg)) + 0.05) / (luminance(bg) + 0.05)

describe('text contrast', () => {
  const skies = Object.entries(SKIES).flatMap(([light, c]) =>
    [c.top, c.sky, c.low, c.ground, c.bottom, c.deep].map((sky) => [light, sky]),
  )
  for (const [light, sky] of skies) {
    it(`is at least 4.5:1 on ${light} ${sky}`, () => {
      for (const bg of [hex(sky), over(Colors.surface, hex(sky))]) {
        for (const text of [Colors.textFaint, Colors.textMuted, Night.textFaint, Night.textMuted])
          expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})
