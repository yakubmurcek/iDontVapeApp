/**
 * The springs behind the cloud's soft body (utils/softBody.ts): a slow roll that
 * never stops, a top that trails behind when the cloud jumps or tilts, and
 * pokes that dent and wobble out. CloudBody draws the result.
 *
 * With Reduce Motion (`still`) or off screen (`active` false) nothing runs.
 */
import { useCallback, useEffect, useMemo } from 'react'
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { clamp, type SoftLimits } from '@/utils/softBody'

/** One roll through the body. */
const WAVE_MS = 5200
/** The top follows the rest of the cloud with this spring: loose, so it overshoots. */
const TRAIL = { stiffness: 210, damping: 9, mass: 0.7 }
const WOBBLE = { stiffness: 170, damping: 5.5, mass: 0.7 }

export interface SoftBody {
  phase: SharedValue<number>
  bend: Readonly<SharedValue<number>>
  drag: Readonly<SharedValue<number>>
  poke: SharedValue<number>
  pokeV: SharedValue<number>
  pokeSide: SharedValue<number>
  limits: SoftLimits
  /** A finger at height `v` (0..1), from `side` (-1 left .. 1 right). */
  pokeAt: (v: number, side: number, strength?: number) => void
  /** Sways the top once to a side and lets it wobble out. */
  sway: (side: number, strength?: number) => void
}

export function useSoftBody({
  limits,
  active,
  still,
  rise,
  tilt,
  look,
}: {
  limits: SoftLimits
  active: boolean
  still: boolean
  /** How high the whole cloud is, art pixels. */
  rise: Readonly<SharedValue<number>>
  /** Its tilt, -1..1. */
  tilt?: SharedValue<number>
  /** Where it looks, -1..1: it leans that way a little. */
  look: SharedValue<number>
}): SoftBody {
  const phase = useSharedValue(0)
  const swayed = useSharedValue(0)
  const poke = useSharedValue(0)
  const pokeV = useSharedValue(0.6)
  const pokeSide = useSharedValue(0)

  useEffect(() => {
    if (still || !active) return
    // On from where it stopped: a whole turn later looks the same, so neither
    // the loop nor a pause ever jumps.
    const from = phase.value % (Math.PI * 2)
    phase.value = from
    phase.value = withRepeat(
      withTiming(from + Math.PI * 2, { duration: WAVE_MS, easing: Easing.linear }),
      -1,
    )
    return () => cancelAnimation(phase)
  }, [active, phase, still])

  // The top chases the body: the gap between them is the wobble.
  const riseTrail = useDerivedValue(() => (still ? rise.value : withSpring(rise.value, TRAIL)))
  const tiltTrail = useDerivedValue(() => {
    const t = tilt ? tilt.value : 0
    return still ? t : withSpring(t, TRAIL)
  })
  const drag = useDerivedValue(() => (riseTrail.value - rise.value) * 0.55)
  const bend = useDerivedValue(() =>
    clamp(
      swayed.value + (tiltTrail.value - (tilt ? tilt.value : 0)) * 0.6 + look.value * 0.28,
      -1,
      1,
    ),
  )

  const pokeAt = useCallback(
    (v: number, side: number, strength = 1) => {
      if (still) return
      pokeV.value = clamp(v, 0, 1)
      pokeSide.value = clamp(side, -1, 1)
      poke.value = withSequence(
        withTiming(strength, { duration: 80, easing: Easing.out(Easing.quad) }),
        withSpring(0, WOBBLE),
      )
    },
    [poke, pokeSide, pokeV, still],
  )
  const sway = useCallback(
    (side: number, strength = 0.8) => {
      if (still) return
      swayed.value = withSequence(
        withTiming(side * strength, { duration: 220, easing: Easing.out(Easing.quad) }),
        withSpring(0, WOBBLE),
      )
    },
    [still, swayed],
  )

  return useMemo(
    () => ({ phase, bend, drag, poke, pokeV, pokeSide, limits, pokeAt, sway }),
    [bend, drag, limits, phase, poke, pokeAt, pokeSide, pokeV, sway],
  )
}
