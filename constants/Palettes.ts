/**
 * What is written and drawn on the sky and on the glass, in each light. By day
 * and at dawn and dusk you are inside a bright cloud, so words are dark ink on
 * milky glass; at night the glass is clear and the words are white.
 *
 * Screens read it with `useColors()` / `useStyles()` (hooks/useColors.ts).
 * `Colors` stays for the few places that are dark in every light.
 */
import type { Light } from '@/utils/daylight'
import { Colors, Night } from './Colors'

export interface Palette extends Record<
  // The dark sky's own colours are not for words or cards: use `sheet` or `bg`.
  Exclude<
    keyof typeof Colors | keyof typeof Night,
    'skyTop' | 'sky' | 'skyLow' | 'ground' | 'bottom' | 'deep'
  >,
  string
> {
  /** White words on a dark sky. */
  dark: boolean
  /** A small sheet or dialog of its own colour. */
  sheet: string
  /** Picked things: a tab, a day, a tile. */
  picked: string
  /** Drawn, not written: bars, dots and discs keep their bright colours in every light. */
  fillPink: string
  fillMint: string
  fillPeach: string
  mintDim: string
}

const NIGHT: Palette = {
  ...Night,
  ...Colors,
  dark: true,
  sheet: Night.sky,
  danger: '#FFA9A1',
  textFaint: 'rgba(225, 228, 255, 0.92)',
  // Words a touch lighter than Night's, to read on the milky corner of the glass.
  pink: '#FFC4DB',
  warm: '#FFD8BF',
  peach: '#FFD8BF',
  picked: 'rgba(255, 255, 255, 0.22)',
  fillPink: Night.pink,
  fillMint: Night.mint,
  fillPeach: Night.peach,
  mintDim: 'rgba(142, 240, 200, 0.16)',
}

function bright(ink: string, muted: string, faint: string, accent: string, bg: string): Palette {
  return {
    ...NIGHT,
    dark: false,
    bg,
    sheet: bg,
    text: ink,
    textMuted: muted,
    textFaint: faint,
    surface: 'rgba(255, 255, 255, 0.5)',
    surfaceRaised: 'rgba(255, 255, 255, 0.62)',
    glass: 'rgba(255, 255, 255, 0.5)',
    picked: 'rgba(255, 255, 255, 0.92)',
    border: 'rgba(40, 48, 120, 0.13)',
    borderStrong: 'rgba(40, 48, 120, 0.26)',
    glassBorder: 'rgba(255, 255, 255, 0.8)',
    track: 'rgba(40, 48, 120, 0.13)',
    accent,
    accentDim: 'rgba(92, 84, 214, 0.14)',
    lilac: accent,
    lilacStrong: accent,
    cloudGrey: faint,
    success: '#07543A',
    mint: '#12996B',
    warm: '#833609',
    peach: '#833609',
    warmDim: 'rgba(255, 220, 196, 0.86)',
    mintDim: 'rgba(196, 246, 224, 0.86)',
    fillPink: '#FF8FBD',
    fillMint: '#3CCB9A',
    fillPeach: '#FFA878',
    onLilac: '#FFFFFF',
    pink: '#8B184D',
    danger: '#8F1711',
  }
}

export const PALETTES: Record<Light, Palette> = {
  dawn: bright('#2A1D4D', '#3D3064', '#43366A', '#5036A4', '#E9D3E2'),
  day: bright('#14214E', '#2E3E74', '#3A4A80', '#4340B4', '#CFE2F6'),
  // The deepest of the bright skies, so its coloured words go darker too.
  dusk: {
    ...bright('#231A4A', '#33285E', '#382D64', '#3F2590', '#D9BFE0'),
    success: '#05412D',
    warm: '#672A06',
    peach: '#672A06',
    pink: '#751040',
    danger: '#76110C',
  },
  night: NIGHT,
}
