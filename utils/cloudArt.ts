/**
 * Which picture(s) the Today cloud shows for a stage. A stage is drawn either
 * as layers (the cloud body over a backdrop of sky and rock, with a contact
 * shadow on the rock between them, so the cloud can float on its own) or, until its render has been split with
 * scripts/cut-cloud-layers.py, as one flat picture that moves as a whole.
 *
 * Generic over the image type so it stays pure (no React Native imports).
 */

export type StageArt<T> = {
  /** The whole scene in one picture: always there, the fallback. */
  flat: T
  /** The cloud alone, same size as `flat`, transparent around it. */
  body?: T
  /** `flat` with the cloud removed and filled in. */
  backdrop?: T
  /** The cloud's contact shadow, drawn on the rock only; same size as `flat`. */
  shadow?: T
}

export type ResolvedArt<T> =
  | { kind: 'layers'; body: T; backdrop: T; shadow: T }
  | { kind: 'flat'; picture: T }

/** The art for `stageIndex`, clamped to the stages there are. */
export function resolveStageArt<T>(
  stages: readonly StageArt<T>[],
  stageIndex: number,
): ResolvedArt<T> {
  if (stages.length === 0) throw new Error('resolveStageArt: no stages')
  const i = Number.isFinite(stageIndex)
    ? Math.max(0, Math.min(stages.length - 1, Math.floor(stageIndex)))
    : 0
  const { flat, body, backdrop, shadow } = stages[i]
  return body != null && backdrop != null && shadow != null
    ? { kind: 'layers', body, backdrop, shadow }
    : { kind: 'flat', picture: flat }
}

/**
 * Where the cloud sits in the scene picture, as fractions of its width and
 * height (measured from the cut of the interim art; the script prints the
 * contact point). `contact` is the middle of the underside where it rests on
 * the rock: squash, stretch and the shadow's narrowing are anchored there.
 */
export const CLOUD_IN_SCENE = {
  left: 0.214,
  right: 0.764,
  top: 0.155,
  contactX: 0.489,
  contactY: 0.742,
} as const
