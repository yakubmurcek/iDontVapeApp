import { Platform } from 'react-native'
/**
 * Palette for the remake: calm and dark, one accent.
 *
 * Mint is the only "you're doing well" colour. Warm amber is reserved for
 * slips and cravings, and is never used to shame (no red for a slip). Red is
 * only for destructive actions such as wiping data.
 */
export const Colors = {
  bg: '#0F1214',
  surface: '#171B1E',
  surfaceRaised: '#1F2428',
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',

  text: '#F3F5F4',
  textMuted: 'rgba(243, 245, 244, 0.66)',
  textFaint: 'rgba(243, 245, 244, 0.42)',

  accent: '#7ED9B8',
  accentDim: 'rgba(126, 217, 184, 0.14)',
  accentGlow: 'rgba(126, 217, 184, 0.32)',
  onAccent: '#0B1A14',

  warm: '#F0B36A',
  warmDim: 'rgba(240, 179, 106, 0.14)',

  danger: '#E8685D',
} as const

/**
 * Night sky for the cloud redesign (2026-11-30): taken from the owner's 3D
 * reference. Screens move onto it one by one, starting with Today.
 */
export const Night = {
  skyTop: '#0D1D49',
  sky: '#22306A',
  skyLow: '#2B3A79',
  ground: '#232B5E',
  bottom: '#1A2048',
  glass: 'rgba(255, 255, 255, 0.08)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  text: '#FFFFFF',
  textMuted: 'rgba(225, 228, 255, 0.72)',
  textFaint: 'rgba(225, 228, 255, 0.5)',
  lilac: '#DCD9FF',
  lilacStrong: '#B9B2FF',
  onLilac: '#161A3D',
  track: 'rgba(255, 255, 255, 0.12)',
  mint: '#8EF0C8',
  pink: '#FFB3D1',
  peach: '#FFC9A8',
} as const

export const Radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const

export const Space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const

/** Numerals that don't jitter while a clock ticks. */
export const TABULAR = { fontVariant: ['tabular-nums' as const] }

/** SF Pro Rounded on iOS; the platform default elsewhere. */
export const Rounded = Platform.select({ ios: { fontFamily: 'ui-rounded' }, default: {} })
