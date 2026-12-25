/** The colours of the beads, tubes and buttons of coloured light (components/ui/Gem.tsx). */
export type GemColor = 'pink' | 'mint' | 'peach' | 'lilac' | 'violet'

/** Highlight, body, foot, glow. */
export const GEMS: Record<GemColor, readonly [string, string, string, string]> = {
  pink: ['#FFB3D3', '#FF8FBF', '#FF79B0', 'rgba(255,110,170,0.5)'],
  mint: ['#8BEBC9', '#55DBAE', '#3BCB9C', 'rgba(40,205,150,0.45)'],
  peach: ['#FFCFAE', '#FFB184', '#FF9C6A', 'rgba(255,150,95,0.45)'],
  // Deep enough for white words.
  violet: ['#6A57E2', '#5A47D4', '#3F2DAE', 'rgba(90,71,212,0.45)'],
  lilac: ['#E0DBFF', '#A79BFF', '#8A7CF2', 'rgba(125,110,240,0.45)'],
}
