/**
 * Light moving in the glass.
 * - `Glint`: a soft band that runs across a card once, when it comes in.
 * - `TouchLight`: a glow under the finger that spreads and fades, driven by
 *   PressableScale (`glow`).
 * Both are clipped to the glass and gone with Reduce Motion.
 */
import { LinearGradient } from 'expo-linear-gradient'
import React, { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'

const BAND = 130

export function Glint({ dark }: { dark: boolean }) {
  const still = useReducedMotion()
  const [width, setWidth] = useState(0)
  const run = useSharedValue(0)
  useEffect(() => {
    if (still || width === 0) return
    run.value = withDelay(450, withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }))
  }, [run, still, width])
  const band = useAnimatedStyle(() => ({
    opacity: interpolate(run.value, [0, 0.15, 0.8, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: interpolate(run.value, [0, 1], [-BAND, width + BAND / 2]) },
      { rotate: '16deg' },
    ],
  }))
  if (still) return null
  const light = dark ? 'rgba(210,220,255,0.2)' : 'rgba(255,255,255,0.75)'
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Animated.View style={[styles.band, band]}>
        <LinearGradient
          colors={['rgba(255,255,255,0)', light, 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  )
}

export interface Touch {
  x: SharedValue<number>
  y: SharedValue<number>
  /** 0 = no finger, 1 = lit. */
  lit: SharedValue<number>
}

export function TouchLight({ touch, radius }: { touch: Touch; radius: number }) {
  const spot = useAnimatedStyle(() => ({
    opacity: touch.lit.value,
    transform: [
      { translateX: touch.x.value },
      { translateY: touch.y.value },
      { scale: 0.6 + 0.6 * touch.lit.value },
    ],
  }))
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius }]}
    >
      <Animated.View style={[styles.spot, spot]} />
    </View>
  )
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: '-40%', bottom: '-40%', left: 0, width: BAND },
  clip: { overflow: 'hidden' },
  spot: {
    position: 'absolute',
    left: -2,
    top: -2,
    width: 4,
    height: 4,
    borderRadius: 2,
    boxShadow: '0 0 46px 34px rgba(255,255,255,0.55)',
  },
})
