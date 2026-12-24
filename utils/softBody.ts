/**
 * How the cloud's body bends: one picture drawn as thin rows (components/cloud/
 * CloudBody.tsx), each moved by `warp`, so the cloud behaves like jelly instead
 * of a stiff cut-out. Pure numbers and worklets, no React Native imports.
 *
 * Everything is in the cloud art's own pixels (faceShapes.ts ART_SIZE), and `v`
 * is how far up the cloud a row sits: 0 at the foot, 1 at the top. The foot
 * never moves, so the cloud stays seated on whatever it rests on.
 */

/** The cloud inside its art: top of the body, and the line it rests on. */
export const BODY_TOP = 72
export const BODY_BOTTOM = 372
export const BODY_FOOT = 355
/** Its middle, which rows widen around. */
export const BODY_CENTRE_X = 417
export const BODY_WIDTH = 474

/** How far a cloud may bend. The Today hero sits in a scene, so it gets less. */
export interface SoftLimits {
  /** The slow roll that runs through the body all the time, 1 = full. */
  wave: number
  /** Sideways bend at the top. */
  bend: number
  /** The top trailing upwards (after a fall), and downwards (in a jump). */
  up: number
  down: number
  /** How deep a poke goes, 1 = full. */
  poke: number
  /** A row is never narrower than this share of its width. */
  narrowest: number
}

/** On its own on a sheet: nothing around it to bump into. */
export const FREE_SOFT: SoftLimits = {
  wave: 1,
  bend: 15,
  up: 16,
  down: 20,
  poke: 1,
  narrowest: 0.9,
}

/**
 * In the Today scene: small enough that no pose comes near an earned star
 * (tests/softBody.test.ts checks every slot), and a row never gets narrower,
 * which would uncover the filled-in hole behind the cloud.
 */
export const HERO_SOFT: SoftLimits = {
  wave: 0.6,
  bend: 4,
  up: 6,
  down: 12,
  poke: 0.3,
  narrowest: 1,
}

/** Where the body is right now. */
export interface SoftPose {
  /** The roll's clock, in radians. Any whole turn looks the same. */
  phase: number
  /** -1..1 of `limits.bend`, positive to the right. */
  bend: number
  /** Art pixels the top trails, positive upwards. */
  drag: number
  /** A poke's spring: 1 pressed in, below 0 bulging back out. */
  poke: number
  /** Where it was poked: height (0..1) and side (-1 left .. 1 right). */
  pokeV: number
  pokeSide: number
}

export interface Warp {
  /** Sideways shift, art pixels. */
  dx: number
  /** Width, 1 = as drawn. */
  sx: number
  /** Upward shift, art pixels. */
  dy: number
}

const WAVE_SHIFT = 2.6
const WAVE_WIDTH = 0.013
const POKE_WIDTH = 0.07
const POKE_SHIFT = 9
/** Half the height a poke spreads over. */
const POKE_SPREAD = 0.28

export function clamp(n: number, low: number, high: number): number {
  'worklet'
  return Math.min(high, Math.max(low, n))
}

/** `n` on a grid of `step`. */
export function onGrid(n: number, step: number): number {
  'worklet'
  return Math.round(n / step) * step
}

/** Height of an art row on the body, 0 (foot and below) to 1 (top). */
export function heightOf(artY: number): number {
  'worklet'
  return clamp((BODY_FOOT - artY) / (BODY_FOOT - BODY_TOP), 0, 1)
}

/** How the row at height `v` moves in this pose. */
export function warp(v: number, pose: SoftPose, limits: SoftLimits): Warp {
  'worklet'
  // Little at the foot, all of it from the shoulders up.
  const free = v * (2 - v)
  const near = (v - pose.pokeV) / POKE_SPREAD
  const dent = clamp(pose.poke, -1, 1) * limits.poke * Math.exp(-near * near)
  const dx =
    limits.wave * WAVE_SHIFT * Math.sin(pose.phase - 2.4 * v) * free +
    clamp(pose.bend, -1, 1) * limits.bend * Math.pow(v, 1.5) -
    clamp(pose.pokeSide, -1, 1) * POKE_SHIFT * dent * free
  const sx =
    1 +
    limits.wave * WAVE_WIDTH * Math.sin(pose.phase + 1.2 - 3.8 * v) * (0.35 + 0.65 * free) -
    POKE_WIDTH * dent
  const dy = clamp(pose.drag, -limits.down, limits.up) * Math.pow(v, 1.4)
  return { dx, sx: Math.max(limits.narrowest, sx), dy }
}

/** One row of the drawn body, in points. `overlap` reaches under the row above. */
export interface BodyRow {
  top: number
  height: number
}

/**
 * Splits the body into rows for a cloud drawn at `scale` points per art pixel.
 * Row edges sit on whole device pixels, or the picture would jump at each edge.
 * Every row but the first starts `OVERLAP` early, over the end of the row above:
 * without it a hairline of sky shows between two rows that move apart.
 */
export function bodyRows(scale: number, pixelRatio: number): BodyRow[] {
  const snap = (n: number) => Math.round(n * pixelRatio) / pixelRatio
  const top = snap((BODY_TOP - 2) * scale)
  const bottom = snap((BODY_BOTTOM + 2) * scale)
  const count = clamp(Math.round((bottom - top) / ROW_PT), 10, 24)
  const overlap = snap(1)
  const rows: BodyRow[] = []
  let from = top
  for (let i = 1; i <= count; i++) {
    const to = i === count ? bottom : snap(top + ((bottom - top) * i) / count)
    const start = i === 1 ? from : from - overlap
    rows.push({ top: start, height: to - start })
    from = to
  }
  return rows
}
/** About this many points a row: thin enough that a bend has no steps. */
const ROW_PT = 6
