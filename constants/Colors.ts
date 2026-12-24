import { Platform } from 'react-native'
/**
 * App-wide palette: the night sky of the cloud look (2026-11-30, from the
 * owner's 3D reference). Surfaces are frosted glass over the sky gradient
 * (`Sky`), so they are translucent by design.
 *
 * Lilac is the main action colour, mint means "you're doing well", peach is
 * for slips and cravings and never shames. Red only for destructive actions.
 */
export const Colors = {
  bg: '#1A2048',
  surface: 'rgba(255, 255, 255, 0.08)',
  surfaceRaised: 'rgba(255, 255, 255, 0.13)',
  border: 'rgba(255, 255, 255, 0.14)',
  borderStrong: 'rgba(255, 255, 255, 0.24)',

  text: '#FFFFFF',
  textMuted: 'rgba(225, 228, 255, 0.88)',
  // 0.74 is the least that keeps small text at 4.5:1 (WCAG AA) on a card over
  // the lightest part of the sky; tests/contrast.test.ts holds the line.
  textFaint: 'rgba(225, 228, 255, 0.74)',

  accent: '#DCD9FF',
  accentDim: 'rgba(220, 217, 255, 0.16)',
  accentGlow: 'rgba(185, 178, 255, 0.45)',
  onAccent: '#161A3D',

  success: '#8EF0C8',

  warm: '#FFC9A8',
  warmDim: 'rgba(255, 201, 168, 0.14)',

  danger: '#FF8A80',
} as const

/**
 * Night sky for the cloud redesign (2026-11-30): taken from the owner's 3D
 * reference. The named sky stops and the extra accent colours live here.
 */
export const Night = {
  skyTop: '#0D1D49',
  sky: '#22306A',
  skyLow: '#2B3A79',
  ground: '#232B5E',
  bottom: '#1A2048',
  /** Deep water under the waves of "I'm craving". */
  deep: '#1B2354',
  glass: 'rgba(255, 255, 255, 0.08)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  text: '#FFFFFF',
  textMuted: 'rgba(225, 228, 255, 0.88)',
  textFaint: 'rgba(225, 228, 255, 0.74)',
  lilac: '#DCD9FF',
  lilacStrong: '#B9B2FF',
  onLilac: '#161A3D',
  track: 'rgba(255, 255, 255, 0.12)',
  mint: '#8EF0C8',
  pink: '#FFB3D1',
  peach: '#FFC9A8',
  blue: '#9CCBFF',
  sun: '#FFDD8F',
  cloudGrey: '#B4BAE0',
} as const

export const Radius = { sm: 12, md: 20, lg: 28, pill: 999 } as const

export const Space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const

/** Numerals that don't jitter while a clock ticks. */
export const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** SF Pro Rounded on iOS; the platform default elsewhere. */
export const Rounded = Platform.select({ ios: { fontFamily: 'ui-rounded' }, default: {} })
