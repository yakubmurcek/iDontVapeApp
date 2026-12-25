/**
 * A bank of cloud drifting under the button on Today, where nothing needs
 * reading. Rendered by scripts/cloudscape, once per light. It rests with Reduce
 * Motion and while the screen is covered.
 */
import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'
import { useIsFocused } from '@react-navigation/native'
import React, { useEffect } from 'react'
import { type ImageSourcePropType, type StyleProp, StyleSheet, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

const BANK: Record<Light, ImageSourcePropType> = {
  dawn: require('@/assets/images/sky/bank-dawn.webp'),
  day: require('@/assets/images/sky/bank-day.webp'),
  dusk: require('@/assets/images/sky/bank-dusk.webp'),
  night: require('@/assets/images/sky/bank-night.webp'),
}
/** Width over height of the picture. */
const RATIO = 1200 / 560

interface DriftProps {
  width: number
  /** How far it wanders to each side, in points; negative starts the other way. */
  drift?: number
  /** Seconds from one side to the other. */
  seconds?: number
  opacity?: number
  /** Off when something covers it that isn't a screen, like the paywall. */
  active?: boolean
  style?: StyleProp<ViewStyle>
}

export function DriftingCloud({
  width,
  drift = 14,
  seconds = 16,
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
    transform: [{ translateX: t.value * drift }],
  }))
  return (
    <Animated.Image
      source={BANK[light]}
      fadeDuration={0}
      style={[styles.cloud, { width, height: width / RATIO, opacity }, style as object, move]}
      accessible={false}
    />
  )
}

const styles = StyleSheet.create({ cloud: { position: 'absolute' } })
