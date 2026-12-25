/** The colours of the beads, tubes and buttons of coloured light (components/ui/Gem.tsx). */
export type GemColor = 'pink' | 'mint' | 'peach' | 'lilac' | 'violet'

/** Highlight, body, foot, glow. */
export const GEMS: Record<GemColor, readonly [string, string, string, string]> = {
  pink: ['#FFD0E4', '#FF8FBF', '#F2609F', 'rgba(255,110,170,0.5)'],
  mint: ['#C4FBE4', '#4FDCAB', '#1FB588', 'rgba(40,205,150,0.45)'],
  peach: ['#FFE3CC', '#FFB184', '#F98A56', 'rgba(255,150,95,0.45)'],
  // Deep enough for white words.
  violet: ['#6A57E2', '#5A47D4', '#3F2DAE', 'rgba(90,71,212,0.45)'],
  lilac: ['#E0DBFF', '#A79BFF', '#8A7CF2', 'rgba(125,110,240,0.45)'],
}
