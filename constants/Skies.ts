import { Night } from '@/constants/Colors'
import type { Light } from '@/utils/daylight'

/**
 * The sky at each time of day, top to bottom, and the light in it. Every stop,
 * with its glow on top, is dark enough for the app's white text:
 * tests/contrast.test.ts checks them all, so a brighter day has to come from the picture, not from here.
 */
export interface SkyColors {
  top: string
  sky: string
  low: string
  ground: string
  bottom: string
  /** Deep water under the waves of "I'm craving". */
  deep: string
  /** Soft lights: low on the left, high on the right, at the foot. */
  glows: readonly { color: string; opacity: number }[]
}

export const SKIES: Record<Light, SkyColors> = {
  dawn: {
    top: '#26356F',
    sky: '#3A3F7C',
    low: '#473D77',
    ground: '#3C3768',
    bottom: '#29285A',
    deep: '#2B2C61',
    glows: [
      { color: '#E08A7A', opacity: 0.16 },
      { color: '#C77BC0', opacity: 0.11 },
      { color: Night.peach, opacity: 0.12 },
    ],
  },
  day: {
    top: '#1A3D7E',
    sky: '#1D407F',
    low: '#1E4182',
    ground: '#1F3D79',
    bottom: '#1D3265',
    deep: '#1E376F',
    glows: [
      { color: '#3D8BFF', opacity: 0.16 },
      { color: '#4E9BFF', opacity: 0.1 },
      { color: '#8FC4FF', opacity: 0.08 },
    ],
  },
  // The owner's reference, as painted.
  dusk: {
    top: Night.skyTop,
    sky: Night.sky,
    low: Night.skyLow,
    ground: Night.ground,
    bottom: Night.bottom,
    deep: Night.deep,
    glows: [
      { color: Night.pink, opacity: 0.2 },
      { color: Night.lilacStrong, opacity: 0.18 },
      { color: Night.peach, opacity: 0.12 },
    ],
  },
  night: {
    top: '#050B22',
    sky: '#0A1436',
    low: '#101C48',
    ground: '#0E1840',
    bottom: '#0A1130',
    deep: '#0B1338',
    glows: [
      { color: '#5B6BD0', opacity: 0.12 },
      { color: '#8FA0F0', opacity: 0.13 },
      { color: '#5B6BD0', opacity: 0.08 },
    ],
  },
}
