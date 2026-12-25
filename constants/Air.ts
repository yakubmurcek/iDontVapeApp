/**
 * The air you are in, in each light (components/ui/Sky.tsx).
 * tests/contrast.test.ts holds the words readable on all of it.
 */
import type { Light } from '@/utils/daylight'

export interface Air {
  /** The deep sky over the hero (Today, the welcome), dark enough for white words. */
  open: readonly [string, string]
  /** Behind the button at the bottom: on Today, and on every sheet and question. */
  foot: { open: string; sheet: string }
  /** Under the waves of "I'm craving". */
  deep: string
  /** How solid the cloud drifting in front of the picture is. */
  clouds: number
  /** Mist over the picture where words lie straight on it: top, middle, foot. */
  veil: readonly [string, string, string]
  /**
   * Measured from the picture by scripts/cloudscape/measure.py: the darkest and the
   * lightest spot (1st and 99th percentile) of its sky, of its
   * sea of cloud, and of that sea seen through glass.
   */
  picture: Record<'sky' | 'field' | 'blurred', readonly [string, string]>
}

export const AIR: Record<Light, Air> = {
  dawn: {
    open: ['#3C3F7E', '#5D4B8B'],
    foot: { open: '#EBC3C4', sheet: '#FBE6DB' },
    deep: '#EFD3DF',
    clouds: 0.9,
    veil: ['rgba(246,226,236,0.55)', 'rgba(250,232,236,0.3)', 'rgba(253,238,232,0.26)'],
    picture: {
      sky: ['#9D90CF', '#F6D1D1'],
      field: ['#DBBBCB', '#F7DCD5'],
      blurred: ['#DDBCCB', '#F6DBD6'],
    },
  },
  day: {
    open: ['#225DAB', '#2865B1'],
    foot: { open: '#B9D8F4', sheet: '#EAF3FC' },
    deep: '#C6DDF4',
    clouds: 0.9,
    veil: ['rgba(212,232,252,0.62)', 'rgba(226,240,254,0.28)', 'rgba(236,246,255,0.2)'],
    picture: {
      sky: ['#4E90DE', '#BED7F5'],
      field: ['#C9D2EF', '#E1E4F5'],
      blurred: ['#C5D4EC', '#E0E3F4'],
    },
  },
  dusk: {
    open: ['#17265A', '#3B3F8C'],
    foot: { open: '#CFA0C6', sheet: '#F3D6DF' },
    deep: '#DBC2E3',
    clouds: 0.9,
    veil: ['rgba(226,206,242,0.6)', 'rgba(236,212,238,0.38)', 'rgba(246,222,236,0.3)'],
    picture: {
      sky: ['#8070C3', '#D1A5D0'],
      field: ['#C69ECC', '#EAB9C6'],
      blurred: ['#C7A0CC', '#E8B8C6'],
    },
  },
  night: {
    open: ['#060C24', '#0C1740'],
    foot: { open: '#24336F', sheet: '#1F2E69' },
    deep: '#121D4B',
    clouds: 0.7,
    veil: ['rgba(10,18,54,0.3)', 'rgba(12,20,60,0.34)', 'rgba(14,22,66,0.34)'],
    picture: {
      sky: ['#0C1234', '#203073'],
      field: ['#222F6C', '#2F4485'],
      blurred: ['#21316E', '#2D4283'],
    },
  },
}
