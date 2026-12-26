/** The colours for the light outside, and styles made from them (made once per light). */
import { type Palette, PALETTES } from '@/constants/Palettes'

import { useDaylight } from './useDaylight'

export function useColors(): Palette {
  return PALETTES[useDaylight()]
}

const made = new WeakMap<object, Map<Palette, unknown>>()

/** `make` must live outside the component: its result is kept per palette. */
export function useStyles<T>(make: (colors: Palette) => T): T {
  const colors = useColors()
  let byPalette = made.get(make)
  if (!byPalette) made.set(make, (byPalette = new Map()))
  if (!byPalette.has(colors)) byPalette.set(colors, make(colors))
  return byPalette.get(colors) as T
}
