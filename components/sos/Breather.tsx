/**
 * Paced breathing: 4 seconds in, 6 out, a circle that grows and shrinks with
 * a label. Longer out-breaths are the usual advice for calming down.
 * Reduce Motion: the circle stays still and only the label changes.
 */
import { Colors } from '@/constants/Colors'
import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

const IN_MS = 4000
const OUT_MS = 6000

export function Breather({ size = 180 }: { size?: number }) {
  const reduceMotion = useReducedMotion()
  const scale = useSharedValue(0.6)
  const [phase, setPhase] = useState<'in' | 'out'>('in')

  useEffect(() => {
    if (!reduceMotion) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1, { duration: IN_MS, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.6, { duration: OUT_MS, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      )
    }
    let current: 'in' | 'out' = 'in'
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      timer = setTimeout(
        () => {
          current = current === 'in' ? 'out' : 'in'
          setPhase(current)
          tick()
        },
        current === 'in' ? IN_MS : OUT_MS,
      )
    }
    tick()
    return () => clearTimeout(timer)
  }, [scale, reduceMotion])

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={phase === 'in' ? 'Breathe in' : 'Breathe out'}
    >
      <Animated.View
        style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, circle]}
      />
      <Text style={styles.label}>{phase === 'in' ? 'Breathe in' : 'Breathe out'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  circle: {
    position: 'absolute',
    backgroundColor: Colors.accentDim,
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  label: { color: Colors.text, fontSize: 18, fontWeight: '600' },
})
