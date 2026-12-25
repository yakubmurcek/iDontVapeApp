/**
 * The air you are in, in each light (components/ui/Sky.tsx), top to bottom.
 * `open`: under the open sky, dark enough at the top for white words (Today,
 * the welcome). `inside`: inside the cloud, where every sheet and question is.
 * tests/contrast.test.ts holds the words readable on all of them.
 */
import type { Light } from '@/utils/daylight'

export interface Air {
  open: readonly [string, string, string, string]
  inside: readonly [string, string, string, string]
  /** Under the waves of "I'm craving". */
  deep: string
  /** How solid the cloud banks behind the content are. */
  clouds: number
}

export const AIR: Record<Light, Air> = {
  dawn: {
    open: ['#3C3F7E', '#5D4B8B', '#B783AE', '#EBC3C4'],
    inside: ['#D9C5E4', '#EACFE0', '#F6DBDA', '#FBE6DB'],
    deep: '#EFD3DF',
    clouds: 0.8,
  },
  day: {
    open: ['#225DAB', '#2865B1', '#548CCD', '#B9D8F4'],
    inside: ['#B4D3F2', '#CADFF5', '#DDEBF9', '#EAF3FC'],
    deep: '#C6DDF4',
    clouds: 0.95,
  },
  dusk: {
    open: ['#17265A', '#3B3F8C', '#8E70B8', '#CFA0C6'],
    inside: ['#C6B4E4', '#D8BEE2', '#EAC9DE', '#F3D6DF'],
    deep: '#DBC2E3',
    clouds: 0.55,
  },
  night: {
    open: ['#060C24', '#0C1740', '#1A2861', '#24336F'],
    inside: ['#0B1539', '#121E4D', '#1A2861', '#1F2E69'],
    deep: '#121D4B',
    clouds: 0.23,
  },
}
