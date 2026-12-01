/**
 * The cloud scene at the top of Today: a rendered stage picture that breathes
 * slowly, under a sky the user fills: one star per closed day and a brighter
 * one per craving beaten (utils/dailyLoop.ts `starField`, F16). A new star
 * flies up from the cloud on a short arc and lands with a success haptic
 * (F14). Nothing removes a star; a slip never does. With `scrollY` it moves in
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
import type { StarSpec } from '@/utils/dailyLoop'
import * as Haptics from 'expo-haptics'
import React, { useEffect } from 'react'
import { Image, StyleSheet } from 'react-native'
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
  const glow = useSharedValue(bright ? 0.7 : 0.4)
  // 0 = at the cloud, 1 = in place. Stars already in the sky start in place.
  const flight = useSharedValue(arriving ? 0 : 1)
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
    if (!haptic) return
    const timer = setTimeout(
      () =>
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
      still ? 0 : ARRIVE_DELAY_MS + ARRIVE_MS,
    )
    return () => clearTimeout(timer)
  }, [arriving, flight, haptic, still])

  useEffect(() => {
    if (still) return
    // A slow twinkle, offset per star so the sky never pulses in unison.
    glow.value = withDelay(
      (spec.index * 733 + (bright ? 400 : 0)) % 2600,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1400 }),
          withTiming(bright ? 0.6 : 0.35, { duration: 1800 }),
        ),
        -1,
      ),
    )
  }, [bright, glow, spec.index, still])

  const style = useAnimatedStyle(() => {
    const t = flight.value
    // A short arc: up and over from the cloud, settling into place.
    const lift = Math.sin(Math.PI * t) * height * 0.22
    return {
      opacity: t < 1 ? Math.min(1, t * 3) : glow.value,
      transform: [
        { translateX: fromX * (1 - t) },
        { translateY: fromY * (1 - t) - lift },
        { scale: t < 1 ? 0.4 + t * 1.6 - Math.max(0, t - 0.6) * 2.5 : 1 },
      ],
    }
  })

  const size = spec.size
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.star,
        bright && styles.bright,
        { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.8,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 0 },
  },
  bright: {
    backgroundColor: '#FFF4D6',
    shadowColor: '#FFE9B0',
    shadowOpacity: 0.95,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
  },
})
