/**
 * The picture of every craving trigger and every thing to try, so
 * "I'm craving" and the slip screen show pictures to tap instead of a wall of
 * words. One place, so a moment always looks the same.
 */
import type { Glyph } from '@/constants/glyphs'
import type { CravingTrigger, Tactic } from '@/store/logsStore'

export interface Art {
  glyph: Glyph
  /** Evens out shapes drawn small in their box, so all icons look the same size. */
  zoom?: number
  /** A shorter word for under the picture, when the full label is too wide for a tile. */
  short?: string
}

/** Opens Extra help: people and medicine, more than an app can do. */
export const HELP_ART: Art = { glyph: 'support' }

export const TRIGGER_ART: Record<CravingTrigger, Art> = {
  stress: { glyph: 'bolt' },
  alcohol: { glyph: 'wine', zoom: 1.1 },
  social: { glyph: 'friends' },
  routine: { glyph: 'car' },
  waking: { glyph: 'sunrise', zoom: 1.1 },
  handsMouth: { glyph: 'hand', short: 'Busy hands' },
  boredom: { glyph: 'sofa' },
  afterMeal: { glyph: 'meal' },
  emotional: { glyph: 'rain', zoom: 1.1 },
  other: { glyph: 'more' },
}

export const TACTIC_ART: Record<Tactic, Art> = {
  Breathing: { glyph: 'wind' },
  'Cold water': { glyph: 'water' },
  'A walk': { glyph: 'steps', zoom: 1.25 },
  'Gum or mints': { glyph: 'candy', zoom: 1.35 },
  'Texted someone': { glyph: 'message' },
  'Brushed teeth': { glyph: 'toothbrush' },
  'Waited it out': { glyph: 'hourglass' },
}
