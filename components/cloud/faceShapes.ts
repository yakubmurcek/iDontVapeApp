/**
 * The cloud's live face: the shapes behind every expression, as pure numbers
 * and path builders (components/cloud/CloudFace.tsx animates them).
 *
 * Coordinates are the cloud art's own pixels (assets/images/cloud/
 * cloud-body-blank.png, 852 x 478). The face is level and symmetric, centred
 * on the body's mass (alpha centroid x 415, y 240) and a little below the
 * painted one, so the mouth sits clearly under the eyes: a turned face (one
 * eye higher and smaller) read as crooked once the eyes opened.
 *
 * Every feature (each eye, the mouth) is one "lens": two curves between a left
 * and a right corner. `top` and `bottom` bend each curve, in units of the
 * feature's half-width (negative is up). Equal values give a line that the
 * round stroke turns into a painted arc; apart, they give a filled shape. So
 * one shape morphs between a closed sleepy arc (both down), a happy arc (both
 * up), an open eye and an open laugh, and a blink is just the eye closing.
 */

export const ART_SIZE = { width: 852, height: 478 } as const

/** Ink of the painted face, sampled from the original art. */
export const FACE_INK = '#131536'
export const BLUSH = '#FF8DBA'
export const TONGUE = '#F07AA6'

export const FACE_PLACE = {
  leftEye: { x: 362, y: 222, r: 23 },
  rightEye: { x: 474, y: 222, r: 23 },
  mouth: { x: 418, y: 254, r: 22 },
  /** Cheeks, under and outside each eye. */
  leftCheek: { x: 334, y: 256, rx: 26, ry: 14 },
  rightCheek: { x: 502, y: 256, rx: 26, ry: 14 },
  /** Stroke width as a share of a feature's half-width (the painted arcs). */
  stroke: 0.3,
} as const

export interface LensShape {
  top: number
  bottom: number
}

export interface FaceShape {
  eye: LensShape
  mouth: LensShape
  /** Mouth width, 1 = as painted. */
  mouthWidth: number
  /** Eye size, 1 = as painted. */
  eyeScale: number
  /** Pink cheeks, 0..1. */
  blush: number
}

export type CloudMood =
  | 'sleepy'
  | 'calm'
  | 'happy'
  | 'giggle'
  | 'excited'
  | 'proud'
  | 'soft'
  | 'surprised'
  | 'yawn'
  | 'breatheIn'
  | 'breatheOut'

const CLOSED_DOWN: LensShape = { top: 0.62, bottom: 0.62 }
const CLOSED_UP: LensShape = { top: -0.7, bottom: -0.7 }
const OPEN: LensShape = { top: -1.15, bottom: 1.15 }

export const MOODS: Record<CloudMood, FaceShape> = {
  /** Eyes closed, a small smile (smaller than the eyes, so it reads as a mouth). */
  sleepy: {
    eye: CLOSED_DOWN,
    mouth: { top: 0.5, bottom: 0.5 },
    mouthWidth: 0.6,
    eyeScale: 1,
    blush: 0,
  },
  /** Awake and content. */
  calm: {
    eye: OPEN,
    mouth: { top: 0.45, bottom: 0.55 },
    mouthWidth: 0.85,
    eyeScale: 0.9,
    blush: 0.15,
  },
  /** Eyes smiling shut, a wider smile. */
  happy: {
    eye: CLOSED_UP,
    mouth: { top: 0.35, bottom: 1.05 },
    mouthWidth: 1,
    eyeScale: 1,
    blush: 0.6,
  },
  /** Being petted: squeezed shut, open laugh, pink. */
  giggle: {
    eye: CLOSED_UP,
    mouth: { top: 0.2, bottom: 1.6 },
    mouthWidth: 1.1,
    eyeScale: 1.05,
    blush: 1,
  },
  /** Big eyes, big smile. */
  excited: {
    eye: { top: -1.35, bottom: 1.3 },
    mouth: { top: 0.15, bottom: 1.55 },
    mouthWidth: 1.15,
    eyeScale: 1.08,
    blush: 0.7,
  },
  /** A closed-eye beam: you did it. */
  proud: {
    eye: CLOSED_UP,
    mouth: { top: 0.45, bottom: 0.9 },
    mouthWidth: 1.15,
    eyeScale: 1,
    blush: 0.45,
  },
  /** Gentle, after a slip: open, kind, a small flat smile. */
  soft: {
    eye: { top: -0.9, bottom: 1.05 },
    mouth: { top: 0.35, bottom: 0.35 },
    mouthWidth: 0.62,
    eyeScale: 0.88,
    blush: 0.2,
  },
  /** Wide eyes, a small "o". */
  surprised: {
    eye: { top: -1.45, bottom: 1.45 },
    mouth: { top: -0.8, bottom: 0.9 },
    mouthWidth: 0.4,
    eyeScale: 1.1,
    blush: 0,
  },
  /** Eyes shut, mouth wide open and tall. */
  yawn: {
    eye: { top: 0.45, bottom: 0.45 },
    mouth: { top: -1.1, bottom: 1.5 },
    mouthWidth: 0.68,
    eyeScale: 1,
    blush: 0,
  },
  /** Breathing with the user (SOS): calm shut eyes; in through the nose. */
  breatheIn: {
    eye: CLOSED_DOWN,
    mouth: { top: 0.4, bottom: 0.4 },
    mouthWidth: 0.55,
    eyeScale: 1,
    blush: 0.1,
  },
  /** And out through a small "o". */
  breatheOut: {
    eye: CLOSED_DOWN,
    mouth: { top: -0.6, bottom: 0.7 },
    mouthWidth: 0.38,
    eyeScale: 1,
    blush: 0.1,
  },
}

/**
 * One lens in art pixels: corners at x +- r*width around (x, y), curves bent
 * by `top` and `bottom` half-widths. A worklet, so it runs per frame.
 */
export function lensPath(
  x: number,
  y: number,
  r: number,
  width: number,
  top: number,
  bottom: number,
): string {
  'worklet'
  const hw = r * width
  const l = x - hw
  const rr = x + hw
  // Cubic handles at this offset bend the curve 3/4 as far.
  const t = y + top * r
  const b = y + Math.max(bottom, top) * r
  const f = (n: number) => n.toFixed(2)
  return (
    `M${f(l)} ${f(y)}` +
    `C${f(l)} ${f(t)} ${f(rr)} ${f(t)} ${f(rr)} ${f(y)}` +
    `C${f(rr)} ${f(b)} ${f(l)} ${f(b)} ${f(l)} ${f(y)}Z`
  )
}

/** How open an eye lens is, 0 (an arc) to 1 (round): drives its highlight. */
export function openness(top: number, bottom: number): number {
  'worklet'
  return Math.min(1, Math.max(0, (bottom - top - 0.4) / 1.6))
}
