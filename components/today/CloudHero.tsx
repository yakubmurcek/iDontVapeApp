/**
 * The cloud scene at the top of Today: a rendered stage picture that breathes
 * slowly, under a sky the user fills: one star per closed day and a brighter
 * one per craving beaten (utils/dailyLoop.ts `starField`, F16). Earned stars
 * are drawn as four-point sparkles with a soft glow (lilac for a day, warm for
 * a craving), so they never read as the small dots painted into the scene. A
 * new star flies up from the cloud on a short arc, lands with a small pop and
 * a success haptic (F14). Nothing removes a star; a slip never does. With `scrollY` it moves in
 * parallax (lags behind the content) and stretches when the list is pulled
 * down, like a header photo in a native iOS app. The picture's own alpha
 * fades out at the top and bottom, so it melts into whatever sky is behind it.
 *
 * The stage picture is keyed to the highest TOTAL vape-free days ever
 * reached (`stageIndex`, utils/dailyLoop.ts `cloudStageIndex`), never the
 * current run, so a slip never makes the cloud regress (F10). Every stage
 * uses the interim art cut from the owner's reference until his five stage
 * renders (day 1 → day 90) arrive; then they go into `STAGE_ART`.
 */
import { Night } from '@/constants/Colors'
import type { StarSpec } from '@/utils/dailyLoop'
import * as Haptics from 'expo-haptics'
import React, { useEffect } from 'react'
import { Image, StyleSheet } from 'react-native'
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

const SCENE = require('@/assets/images/cloud/scene-interim.png')
const RATIO = 852 / 478

/** One picture per cloud stage (CLOUD_STAGE_DAYS); interim art for all until the renders land. */
const STAGE_ART = [SCENE, SCENE, SCENE, SCENE, SCENE] as const

/** Where a new star starts its flight: the top of the cloud, in percent. */
const LAUNCH = { x: 50, y: 30 }
const ARRIVE_DELAY_MS = 350
const ARRIVE_MS = 950
const POP_MS = 420

/** A four-point sparkle in a 24 x 24 box (concave sides, sharp tips). */
const SPARKLE =
  'M12 0C12.9 7.2 16.8 11.1 24 12C16.8 12.9 12.9 16.8 12 24C11.1 16.8 7.2 12.9 0 12C7.2 11.1 11.1 7.2 12 0Z'
/** How much wider than the star its glow is. */
const HALO = 2.2
const STAR_LOOK = {
  day: { fill: Night.lilac, glow: Night.lilac },
  craving: { fill: '#FFF4D6', glow: '#FFF4D6' },
} as const
const NO_STARS: StarSpec[] = []
const NO_STARS_KEYS: readonly string[] = []

export function CloudHero({
  width,
  scrollY,
  stars = NO_STARS,
  arriving = NO_STARS_KEYS,
  stageIndex = 0,
}: {
  width: number
  scrollY?: SharedValue<number>
  stars?: StarSpec[]
  /** Keys of stars that just appeared: they fly in, the first one with a haptic. */
  arriving?: readonly string[]
  stageIndex?: number
}) {
  const reduceMotion = useReducedMotion()
  const breath = useSharedValue(0)

  useEffect(() => {
    if (reduceMotion) return
    breath.value = withRepeat(
      withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    )
  }, [breath, reduceMotion])

  const sceneStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * breath.value }, { scale: 1 + 0.012 * breath.value }],
  }))

  const height = width / RATIO

  const parallax = useAnimatedStyle(() => {
    const y = scrollY ? scrollY.value : 0
    if (y < 0) {
      // Pulled down: grow from the bottom edge so the cloud stays seated.
      const grow = 1 + -y / (height * 1.6)
      return { transform: [{ translateY: y * 0.5 }, { scale: grow }], opacity: 1 }
    }
    return {
      transform: [{ translateY: y * 0.38 }],
      opacity: interpolate(y, [0, height * 1.1], [1, 0.35], Extrapolation.CLAMP),
    }
  })
  // Stars sit deeper than the cloud and fade out early: behind the glass cards
  // they would read as stray dots on the text.
  const starDepth = useAnimatedStyle(() => {
    const y = scrollY ? scrollY.value : 0
    return {
      transform: [{ translateY: y * 0.6 }],
      opacity: interpolate(y, [0, height * 0.45], [1, 0], Extrapolation.CLAMP),
    }
  })

  const source = STAGE_ART[Math.max(0, Math.min(STAGE_ART.length - 1, stageIndex))]
  const days = stars.filter((s) => s.kind === 'day').length
  const cravings = stars.length - days
  const label =
    stars.length === 0
      ? 'Your cloud, resting calmly. Close a day or beat a craving to add a star.'
      : `Your cloud under ${stars.length} ${stars.length === 1 ? 'star' : 'stars'}: ${days} closed ${days === 1 ? 'day' : 'days'}, ${cravings} ${cravings === 1 ? 'craving' : 'cravings'} beaten.`

  return (
    <Animated.View
      style={[{ width, height }, parallax]}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Animated.View style={[StyleSheet.absoluteFill, sceneStyle]}>
        <Image
          source={source}
          style={{ width, height }}
          resizeMode="cover"
        />
      </Animated.View>
      <Animated.View
        style={[StyleSheet.absoluteFill, starDepth]}
        pointerEvents="none"
      >
        {stars.map((s) => (
          <Star
            key={s.key}
            spec={s}
            width={width}
            height={height}
            still={reduceMotion}
            arriving={arriving.includes(s.key)}
            haptic={arriving[0] === s.key}
          />
        ))}
      </Animated.View>
    </Animated.View>
  )
}

function Star({
  spec,
  width,
  height,
  still,
  arriving,
  haptic,
}: {
  spec: StarSpec
  width: number
  height: number
  still: boolean
  arriving: boolean
  haptic: boolean
}) {
  const bright = spec.kind === 'craving'
  const glow = useSharedValue(1)
  // 0 = at the cloud, 1 = in place. Stars already in the sky start in place.
  const flight = useSharedValue(arriving ? 0 : 1)
  // A short swell as it lands, so the arrival reads as a moment.
  const pop = useSharedValue(1)
  const x = (spec.x / 100) * width
  const y = (spec.y / 100) * height
  const fromX = (LAUNCH.x / 100) * width - x
  const fromY = (LAUNCH.y / 100) * height - y

  useEffect(() => {
    if (!arriving) return
    // Reduce Motion: the star appears in place, still with the haptic.
    flight.value = still
      ? 1
      : withDelay(
          ARRIVE_DELAY_MS,
          withTiming(1, { duration: ARRIVE_MS, easing: Easing.out(Easing.cubic) }),
        )
    if (!still) {
      pop.value = withDelay(
        ARRIVE_DELAY_MS + ARRIVE_MS,
        withSequence(
          withTiming(1.6, { duration: POP_MS * 0.35, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: POP_MS * 0.65, easing: Easing.inOut(Easing.quad) }),
        ),
      )
    }
    if (!haptic) return
    const timer = setTimeout(
      () =>
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
      still ? 0 : ARRIVE_DELAY_MS + ARRIVE_MS,
    )
    return () => clearTimeout(timer)
  }, [arriving, flight, haptic, pop, still])

  useEffect(() => {
    if (still) return
    // A slow, shallow twinkle, offset per star so the sky never pulses in
    // unison; it never dims far enough to look like a painted dot.
    glow.value = withDelay(
      (spec.index * 733 + (bright ? 400 : 0)) % 2600,
      withRepeat(
        withSequence(withTiming(0.82, { duration: 1800 }), withTiming(1, { duration: 1400 })),
        -1,
      ),
    )
  }, [bright, glow, spec.index, still])

  const style = useAnimatedStyle(() => {
    const t = flight.value
    // A short arc: up and over from the cloud, settling into place.
    // Low enough that the highest stars never fly up behind the headline.
    const lift = Math.sin(Math.PI * t) * height * 0.12
    return {
      opacity: t < 1 ? Math.min(1, t * 3) : glow.value,
      transform: [
        { translateX: fromX * (1 - t) },
        { translateY: fromY * (1 - t) - lift },
        { scale: (t < 1 ? 0.4 + t * 1.6 - Math.max(0, t - 0.6) * 2.5 : 1) * pop.value },
        { rotate: `${(1 - t) * 180}deg` },
      ],
    }
  })

  // The box is HALO x the star, so the soft glow drawn around it has room.
  const box = spec.size * HALO
  const look = STAR_LOOK[spec.kind]
  const gradientId = `halo-${spec.key}`
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.star, { left: x - box / 2, top: y - box / 2, width: box, height: box }, style]}
    >
      <Svg
        width={box}
        height={box}
        viewBox={`0 0 ${24 * HALO} ${24 * HALO}`}
      >
        <Defs>
          <RadialGradient
            id={gradientId}
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={look.glow}
              stopOpacity={bright ? 0.42 : 0.32}
            />
            <Stop
              offset="0.45"
              stopColor={look.glow}
              stopOpacity={bright ? 0.16 : 0.12}
            />
            <Stop
              offset="1"
              stopColor={look.glow}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>
        <Circle
          cx={12 * HALO}
          cy={12 * HALO}
          r={12 * HALO}
          fill={`url(#${gradientId})`}
        />
        <Path
          d={SPARKLE}
          fill={look.fill}
          transform={`translate(${12 * (HALO - 1)} ${12 * (HALO - 1)})`}
        />
      </Svg>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  star: { position: 'absolute' },
})
