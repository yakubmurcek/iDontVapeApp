/**
 * Banks of soft cloud drifting slowly behind (or in front of) the glass, so the
 * glass has something to blur. Painted by scripts/make-cloudscape.py, once per
 * light. They rest with Reduce Motion and while the screen is covered.
 */
import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'
import { useIsFocused } from '@react-navigation/native'
import React, { useEffect } from 'react'
import {
  type ImageSourcePropType,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native'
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

type Bank = 'bank' | 'heap' | 'puff'

const ART: Record<Bank, Record<Light, ImageSourcePropType>> = {
  bank: {
    dawn: require('@/assets/images/sky/bank-dawn.webp'),
    day: require('@/assets/images/sky/bank-day.webp'),
    dusk: require('@/assets/images/sky/bank-dusk.webp'),
    night: require('@/assets/images/sky/bank-night.webp'),
  },
  heap: {
    dawn: require('@/assets/images/sky/heap-dawn.webp'),
    day: require('@/assets/images/sky/heap-day.webp'),
    dusk: require('@/assets/images/sky/heap-dusk.webp'),
    night: require('@/assets/images/sky/heap-night.webp'),
  },
  puff: {
    dawn: require('@/assets/images/sky/puff-dawn.webp'),
    day: require('@/assets/images/sky/puff-day.webp'),
    dusk: require('@/assets/images/sky/puff-dusk.webp'),
    night: require('@/assets/images/sky/puff-night.webp'),
  },
}
/** Width over height of each painting. */
const RATIO: Record<Bank, number> = { bank: 1200 / 560, heap: 1200 / 760, puff: 560 / 300 }

interface DriftProps {
  art: Bank
  width: number
  /** How far it wanders to each side, in points; negative starts the other way. */
  drift?: number
  /** Seconds from one side to the other. */
  seconds?: number
  /** Moves against the scroll, as a share of it: far banks move less. */
  scrollY?: SharedValue<number>
  depth?: number
  flip?: boolean
  opacity?: number
  /** Off when something covers it that isn't a screen, like the paywall. */
  active?: boolean
  style?: StyleProp<ViewStyle>
}

export function DriftingCloud({
  art,
  width,
  drift = 14,
  seconds = 16,
  scrollY,
  depth = 0,
  flip = false,
  opacity = 1,
  active = true,
  style,
}: DriftProps) {
  const light = useDaylight()
  const still = useReducedMotion()
  const focused = useIsFocused()
  const t = useSharedValue(0)
  useEffect(() => {
    if (still || !focused || !active) return
    t.value = withRepeat(
      withTiming(t.value > 0 ? -1 : 1, {
        duration: seconds * 1000,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    )
    return () => cancelAnimation(t)
  }, [active, focused, seconds, still, t])
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateX: t.value * drift },
      { translateY: scrollY ? -scrollY.value * depth : 0 },
      { scaleX: flip ? -1 : 1 },
    ],
  }))
  return (
    <Animated.Image
      source={ART[art][light]}
      fadeDuration={0}
      style={[styles.cloud, { width, height: width / RATIO[art], opacity }, style as object, move]}
      accessible={false}
    />
  )
}

/** The banks behind a whole screen. */
export function Cloudscape({
  width,
  height,
  scrollY,
  opacity,
  low = false,
  active,
}: {
  width: number
  height: number
  scrollY?: SharedValue<number>
  opacity: number
  /** Only from the middle down: the top belongs to the scene. */
  low?: boolean
  active?: boolean
}) {
  return (
    <View
      pointerEvents="none"
      style={styles.fill}
    >
      {low ? null : (
        <DriftingCloud
          active={active}
          art="bank"
          width={width * 1.5}
          drift={-18}
          seconds={23}
          flip
          opacity={opacity * 0.7}
          style={{ left: -width * 0.1, top: height * 0.07 }}
        />
      )}
      <DriftingCloud
        active={active}
        art="heap"
        width={width * 1.5}
        seconds={19}
        opacity={opacity}
        scrollY={scrollY}
        depth={0.12}
        style={{ left: -width * 0.25, top: height * 0.37 }}
      />
      <DriftingCloud
        active={active}
        art="bank"
        width={width * 1.7}
        drift={-22}
        seconds={14}
        opacity={opacity}
        scrollY={scrollY}
        depth={0.26}
        style={{ left: -width * 0.5, top: height * 0.66 }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  cloud: { position: 'absolute' },
  fill: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
})
