/**
 * The wave the "I'm craving" cloud rides. One breath is one wave: the water
 * lifts the cloud for the 4 seconds in and lets it down for the 6 seconds out.
 * The drawn wave and the cloud's height and tilt all come from these
 * functions, so the cloud can never leave the surface.
 *
 * Phase: 0 = trough, PI = crest. Heights are in points with y pointing down,
 * like the screen. Worklets, and pure, so the ride can be tested.
 */

export const BREATH_IN_S = 4
export const BREATH_OUT_S = 6
export const BREATH_S = BREATH_IN_S + BREATH_OUT_S

/** Makes the way up shorter than the way down, without a jump in speed. */
const LEAN =
  (Math.PI - (2 * Math.PI * BREATH_IN_S) / BREATH_S) /
  (2 * Math.sin((Math.PI * BREATH_IN_S) / BREATH_S))
/** How much crests are narrower and higher than troughs, as on real water. */
const PEAK = 0.12

/** Where on the wave the cloud is after `t` seconds (0 = the first breath in). */
export function breathPhase(t: number): number {
  'worklet'
  const w = (2 * Math.PI) / BREATH_S
  return w * t + LEAN * (Math.sin(w * (t - BREATH_IN_S / 2)) + Math.sin((w * BREATH_IN_S) / 2))
}

/** True while breathing in at `t` seconds; before 0 it is still the last breath out. */
export function breathingIn(t: number): boolean {
  'worklet'
  const at = t - Math.floor(t / BREATH_S) * BREATH_S
  return at < BREATH_IN_S
}

/** 0..1, how full the lungs are: 0 in the trough, 1 on the crest. */
export function breathFill(phase: number): number {
  'worklet'
  return (1 - Math.cos(phase)) / 2
}

/** Height of the surface at `phase` for a wave of `amp` points. */
export function surfaceY(phase: number, amp: number): number {
  'worklet'
  return amp * (Math.cos(phase) - PEAK * Math.cos(2 * phase))
}

/** Change of surfaceY per radian of phase. */
export function surfaceSlope(phase: number, amp: number): number {
  'worklet'
  return amp * (-Math.sin(phase) + 2 * PEAK * Math.sin(2 * phase))
}

/** Tilt in degrees of something floating at `phase` on a wave `length` points long. */
export function surfaceTilt(phase: number, amp: number, length: number): number {
  'worklet'
  return (Math.atan((surfaceSlope(phase, amp) * 2 * Math.PI) / length) * 180) / Math.PI
}

/**
 * The surface as an SVG path from x = 0 to `span`, phase 0 at x = 0, around the
 * line y = `mid`. A curve through the true points with the true slopes.
 */
export function surfacePath(span: number, length: number, amp: number, mid: number): string {
  const step = length / 16
  const k = (2 * Math.PI) / length
  const y = (x: number) => mid + surfaceY(k * x, amp)
  const dy = (x: number) => surfaceSlope(k * x, amp) * k
  const f = (n: number) => n.toFixed(2)
  let d = `M0 ${f(y(0))}`
  for (let i = 0; i * step < span; i++) {
    const a = i * step
    const b = a + step
    d += `C${f(a + step / 3)} ${f(y(a) + (dy(a) * step) / 3)} ${f(b - step / 3)} ${f(y(b) - (dy(b) * step) / 3)} ${f(b)} ${f(y(b))}`
  }
  return d
}
