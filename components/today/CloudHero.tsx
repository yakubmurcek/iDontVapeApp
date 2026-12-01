/**
 * The cloud scene at the top of Today: a rendered stage picture that breathes
 * slowly, with a few stars that twinkle above it. With `scrollY` it moves in
 * parallax (lags behind the content) and stretches when the list is pulled
 * down, like a header photo in a native iOS app. The picture's own alpha
 * fades out at the top and bottom, so it melts into whatever sky is behind it.
 *
 * The picture is interim art cut from the owner's reference until the stage
 * renders (day 1 → day 90) arrive; then `source` switches by stage.
 */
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

const STARS = [
  { left: '12%', top: '10%', size: 3, delay: 0 },
  { left: '82%', top: '6%', size: 2, delay: 900 },
  { left: '64%', top: '18%', size: 2, delay: 1700 },
  { left: '28%', top: '24%', size: 2, delay: 2400 },
] as const

export function CloudHero({ width, scrollY }: { width: number; scrollY?: SharedValue<number> }) {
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
  const starDepth = useAnimatedStyle(() => ({
    transform: [{ translateY: (scrollY ? scrollY.value : 0) * 0.6 }],
  }))

  return (
    <Animated.View
      style={[{ width, height }, parallax]}
      accessibilityRole="image"
      accessibilityLabel="Your cloud, resting calmly"
    >
      <Animated.View style={[StyleSheet.absoluteFill, sceneStyle]}>
        <Image
          source={SCENE}
          style={{ width, height }}
          resizeMode="cover"
        />
      </Animated.View>
      <Animated.View
        style={[StyleSheet.absoluteFill, starDepth]}
        pointerEvents="none"
      >
        {STARS.map((s, i) => (
          <Star
            key={i}
            {...s}
            still={reduceMotion}
          />
        ))}
      </Animated.View>
    </Animated.View>
  )
}

function Star({
  left,
  top,
  size,
  delay,
  still,
}: {
  left: string
  top: string
  size: number
  delay: number
  still: boolean
}) {
  const glow = useSharedValue(0.35)
  useEffect(() => {
    if (still) return
    glow.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: 1400 }), withTiming(0.35, { duration: 1800 })),
        -1,
      ),
    )
  }, [delay, glow, still])
  const style = useAnimatedStyle(() => ({ opacity: glow.value }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.star,
        {
          left: left as `${number}%`,
          top: top as `${number}%`,
          width: size,
          height: size,
          borderRadius: size,
        },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  star: { position: 'absolute', backgroundColor: '#FFFFFF' },
})
