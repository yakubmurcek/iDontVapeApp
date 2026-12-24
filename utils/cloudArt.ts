/**
 * Which picture(s) the Today cloud shows for a stage. A stage is drawn either
 * as layers (the cloud body over a backdrop of sky and rock, with a contact
 * shadow on the rock between them, so the cloud can float on its own) or, until its render has been split with
 * scripts/cut-cloud-layers.py, as one flat picture that moves as a whole.
 *
 * Generic over the image type so it stays pure (no React Native imports).
 */

/**
 * Where the cloud sits in its scene picture, as fractions of the picture's
 * width and height. `contact` is the middle of the underside where it rests on
 * the rock: squash, stretch and the shadow's narrowing are anchored there.
 * scripts/cut-cloud-layers.py prints it for each cut.
 */
export type CloudPlacement = {
  left: number
  right: number
  top: number
  contactX: number
  contactY: number
}

export type StageArt<T> = {
  /** The whole scene in one picture: always there, the fallback. */
  flat: T
  /** The cloud alone, same size as `flat`, transparent around it. */
  body?: T
  /** `flat` with the cloud removed and filled in. */
  backdrop?: T
  /** The cloud's contact shadow, drawn on the rock only; same size as `flat`. */
  shadow?: T
  /** Where the cloud is in this stage's pictures (needed to animate the layers). */
  cloud?: CloudPlacement
}

export type ResolvedArt<T> =
  | { kind: 'layers'; body: T; backdrop: T; shadow: T; cloud: CloudPlacement }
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
  const { flat, body, backdrop, shadow, cloud } = stages[i]
  return body != null && backdrop != null && shadow != null && cloud != null
    ? { kind: 'layers', body, backdrop, shadow, cloud }
    : { kind: 'flat', picture: flat }
}

/**
 * The art set each cloud stage shows, one per entry of CLOUD_STAGE_DAYS
 * (utils/dailyLoop.ts; a test keeps the two the same length). CloudHero maps
 * each name to its pictures. 'interim' for all until the five renders arrive.
 */
export const STAGE_ART_NAMES = ['interim', 'interim', 'interim', 'interim', 'interim'] as const
export type StageArtName = (typeof STAGE_ART_NAMES)[number]

/**
 * How far the cloud's motion can carry it from rest (components/today/
 * CloudHero.tsx): up to 10 pt of lift, its height stretched up to 7% and its
 * width widened up to 8%, both from the contact point. The whole-cloud motion
 * (CLOUD_MOTION) uses about half of the stretch and the widening; the rest is
 * room for its soft body, which tests/softBody.test.ts holds clear of the stars. Earned stars keep clear of every pose inside this
 * (scripts/layout-stars.py); CloudHero clamps its motion to it.
 */
export const CLOUD_REACH = { liftPt: 10, stretch: 1.07, widen: 1.08 } as const

/**
 * The Today cloud's whole-body motion, as shares of its size: breathing (each
 * way from rest), how much a full squash widens it and a full hop stretches it.
 */
export const CLOUD_MOTION = { breath: 0.0125, squashWiden: 0.035, hopStretch: 0.025 } as const

/** The interim cut's placement, as scripts/cut-cloud-layers.py printed it. */
export const INTERIM_CLOUD: CloudPlacement = {
  left: 0.212,
  right: 0.766,
  top: 0.153,
  contactX: 0.489,
  contactY: 0.742,
}
