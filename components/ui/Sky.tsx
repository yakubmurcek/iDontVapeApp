/**
 * The air every screen sits in: high over a sea of cloud, by day, at dawn, at
 * dusk or at night (hooks/useDaylight.ts). A rendered picture that sways very
 * slowly and slides with the list, a thin mist where words lie straight on it,
 * and one bank of cloud drifting in front. Render it first inside a screen's
 * root view; it fills the view and ignores touches.
 */
import { AIR } from '@/constants/Air'
import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'
import { useIsFocused } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import React, { memo, useEffect } from 'react'
import { type ImageSourcePropType, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import { DriftingCloud } from './Cloudscape'

const PICTURE: Record<Light, ImageSourcePropType> = {
  dawn: require('@/assets/images/sky/air-dawn.webp'),
  day: require('@/assets/images/sky/air-day.webp'),
  dusk: require('@/assets/images/sky/air-dusk.webp'),
  night: require('@/assets/images/sky/air-night.webp'),
}
/** Larger than the screen by this much, so it can move without showing an edge. */
const SPARE = 1.14

/** Kept as it is while its screen counts seconds. */
export const Sky = memo(function Sky({
  open = false,
  solid = 0.3,
  scrollY,
  active = true,
}: {
  /** Under the open sky, with a scene at the top, instead of inside the mist. */
  open?: boolean
  /** How far down the deep sky stays solid (0..1): to the end of the white words. */
  solid?: number
  /** The clouds slide a little with the list over them. */
  scrollY?: SharedValue<number>
  active?: boolean
}) {
  const light = useDaylight()
  const air = AIR[light]
  const { width, height } = useWindowDimensions()
  const still = useReducedMotion()
  const focused = useIsFocused()
  const t = useSharedValue(0)
  useEffect(() => {
    if (still || !focused || !active) return
    t.value = withRepeat(
      withTiming(t.value > 0 ? -1 : 1, { duration: 26000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    )
    return () => cancelAnimation(t)
  }, [active, focused, still, t])
  const sway = useAnimatedStyle(() => ({
    transform: [
      { translateX: t.value * width * 0.05 },
      { translateY: scrollY ? Math.max(-height * 0.06, -scrollY.value * 0.1) : 0 },
      { scale: SPARE + t.value * 0.015 },
    ],
  }))
  // It leaves with the hero, or the cards would slide up onto the dark.
  const leave = useAnimatedStyle(() => ({
    transform: [{ translateY: scrollY ? -Math.max(0, scrollY.value) : 0 }],
  }))
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip]}
      pointerEvents="none"
    >
      <Animated.Image
        source={PICTURE[light]}
        resizeMode="cover"
        fadeDuration={0}
        accessible={false}
        style={[{ width, height }, sway]}
      />
      <LinearGradient
        colors={air.veil}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      {open ? (
        <Animated.View style={[StyleSheet.absoluteFill, leave]}>
          <LinearGradient
            colors={[air.open[0], air.open[1], `${air.open[1]}00`]}
            locations={[0, solid, solid + 0.17]}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
      <DriftingCloud
        art="bank"
        width={width * 1.7}
        drift={-24}
        seconds={15}
        opacity={open ? air.clouds : air.clouds * 0.55}
        active={active}
        scrollY={scrollY}
        depth={0.26}
        style={{ left: -width * 0.45, top: height * 0.6 }}
      />
    </View>
  )
})

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } })
