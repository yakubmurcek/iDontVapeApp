/**
 * A one-shot celebration: pastel sparks fly out from the centre of its
 * parent and fade. Put it behind a big number. Skipped under Reduce Motion.
 */
import { Night } from '@/constants/Colors'
import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'

const COLORS = [Night.mint, Night.pink, Night.lilacStrong, Night.peach]
const SPARKS = 14

export function Burst({
  distance = 110,
  delay = 150,
  sparkScale = 1,
}: {
  distance?: number
  delay?: number
  /** Bigger sparks for a bigger moment (the paywall's purchase). */
  sparkScale?: number
}) {
  const reduceMotion = useReducedMotion()
  const t = useSharedValue(0)

  useEffect(() => {
    if (reduceMotion) return
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }))
  }, [reduceMotion, delay, t])

  if (reduceMotion) return null
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.center]}
    >
      {Array.from({ length: SPARKS }, (_, i) => (
        <Spark
          key={i}
          t={t}
          angle={(i / SPARKS) * Math.PI * 2 + (i % 2) * 0.2}
          distance={distance * (i % 3 === 0 ? 1 : 0.75)}
          size={(i % 3 === 0 ? 10 : 7) * sparkScale}
          color={COLORS[i % COLORS.length]}
        />
      ))}
    </View>
  )
}

function Spark({
  t,
  angle,
  distance,
  size,
  color,
}: {
  t: SharedValue<number>
  angle: number
  distance: number
  size: number
  color: string
}) {
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.7 ? Math.min(1, t.value * 4) : (1 - t.value) / 0.3,
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      { translateY: Math.sin(angle) * distance * t.value },
      { scale: 1 - t.value * 0.5 },
    ],
  }))
  return (
    <Animated.View
      style={[
        styles.spark,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
})
