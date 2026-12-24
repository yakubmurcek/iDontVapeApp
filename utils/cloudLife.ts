/**
 * What the cloud does by itself, and the little things that fly off it: pure
 * choices and numbers (components/cloud/ draws them).
 */

/** Small things it does when nothing happens, so it never just loops. */
export const FIDGETS = ['hop', 'blow', 'lean', 'stretch', 'hum'] as const
export type Fidget = (typeof FIDGETS)[number]

/**
 * Any fidget but the last one, so it never repeats itself. `snug`: there is no
 * room around it, so it blows no cloudlet.
 */
export function pickFidget(last: Fidget | null, random: () => number, snug = false): Fidget {
  const choices = FIDGETS.filter((f) => f !== last && !(snug && f === 'blow'))
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))]
}

/** Quiet time before the next one: sometimes soon, never busy. */
export function fidgetDelay(random: () => number): number {
  return 6000 + random() * 7000
}

/** How far a touch pulls the eyes: near ones less, `FAR_PT` away and beyond fully. */
const FAR_PT = 150

/** The way from the cloud's face to a touch, -1..1 each way (y down). */
export function aimAt(dx: number, dy: number): { x: number; y: number } {
  const far = Math.hypot(dx, dy)
  if (!Number.isFinite(far) || far < 1) return { x: 0, y: 0 }
  const pull = Math.min(1, far / FAR_PT)
  return { x: (dx / far) * pull, y: (dy / far) * pull }
}

export type FxKind = 'puff' | 'blow' | 'heart' | 'spark' | 'z'

/** One thing flying off the cloud. Lengths are shares of the cloud's width. */
export interface FxSpec {
  kind: FxKind
  /** Start, from the middle of the cloud's top edge (y down). */
  x: number
  y: number
  /** Where it ends up from there. */
  dx: number
  dy: number
  size: number
  ms: number
  delay: number
  /** Degrees it turns on the way. */
  turn: number
  /** Drawn behind the cloud, so it comes out from under it. */
  behind: boolean
}

/** The cloud's height as a share of its width (BODY box, utils/softBody.ts). */
const TALL = 300 / 474

/** How far above the cloud a snug one's effects may reach (12 pt over CloudPeek's). */
const SNUG_OVER = 0.1

/** The same thing, stopping short of a ceiling just above the cloud. */
export function underCeiling(f: FxSpec): FxSpec {
  return { ...f, dy: Math.max(f.dy, Math.min(0, f.size / 2 - SNUG_OVER - f.y)) }
}

/** The specs for one burst. `side` (-1 or 1) is the way a `blow` goes. */
export function fxFor(kind: FxKind, count: number, random: () => number, side = 1): FxSpec[] {
  const between = (a: number, b: number) => a + random() * (b - a)
  return Array.from({ length: count }, (_, i): FxSpec => {
    const way = i % 2 === 0 ? -1 : 1
    switch (kind) {
      case 'puff':
        // Pushed out sideways at the foot, as from under a landing.
        return {
          kind,
          x: way * between(0.28, 0.42),
          y: TALL * between(0.84, 0.95),
          dx: way * between(0.1, 0.27),
          dy: -between(0, 0.1),
          size: between(0.1, 0.19),
          ms: between(700, 1000),
          delay: i * 25,
          turn: way * between(4, 14),
          behind: true,
        }
      case 'blow':
        return {
          kind,
          x: side * 0.06,
          y: TALL * 0.62,
          dx: side * between(0.62, 0.74),
          dy: -between(0.08, 0.18),
          size: between(0.15, 0.19),
          ms: between(1700, 2000),
          delay: i * 160,
          turn: side * between(6, 16),
          behind: false,
        }
      case 'heart':
        return {
          kind,
          x: between(-0.24, 0.24),
          y: TALL * between(0.1, 0.3),
          dx: between(-0.12, 0.12),
          dy: -between(0.32, 0.5),
          size: between(0.1, 0.15),
          ms: between(1200, 1500),
          delay: i * 120,
          turn: between(-22, 22),
          behind: false,
        }
      case 'spark': {
        // A fan over the top, evenly spread so it never clumps.
        const angle = Math.PI * (1.08 - (1.16 * (i + between(0.25, 0.75))) / count)
        const far = between(0.5, 0.72)
        return {
          kind,
          x: Math.cos(angle) * 0.2,
          y: TALL * 0.45 - Math.sin(angle) * 0.12,
          dx: Math.cos(angle) * far,
          dy: -Math.sin(angle) * far * 0.8,
          size: between(0.08, 0.14),
          ms: between(800, 1050),
          delay: between(0, 90),
          turn: way * between(60, 140),
          behind: true,
        }
      }
      case 'z':
        return {
          kind,
          x: 0.24,
          y: TALL * 0.08,
          dx: between(0.1, 0.18),
          dy: -between(0.24, 0.32),
          size: between(0.1, 0.13),
          ms: 2400,
          delay: i * 700,
          turn: between(6, 16),
          behind: false,
        }
    }
  })
}
