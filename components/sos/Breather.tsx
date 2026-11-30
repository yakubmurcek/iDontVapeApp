/**
 * Paced breathing: 4 seconds in, 6 out. The cloud, in a round window with a
 * soft glow, grows as you breathe in and shrinks as you breathe out, with a
 * label under it. Longer out-breaths are the usual advice for calming down.
 * Reduce Motion: the cloud stays still and only the label changes.
 */
import { Ring } from '@/components/today/Ring'
import { Colors, Night, Rounded } from '@/constants/Colors'
import React, { useEffect, useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

const CLOUD = require('@/assets/images/cloud/breather.jpg')

/** Room between the cloud and the time ring. */
const RING_GAP = 56

const IN_MS = 4000
const OUT_MS = 6000

interface BreatherProps {
  size?: number
  /** 0..1: draws a ring around the cloud that fills as time passes. */
  progress?: number
}

export function Breather({ size = 180, progress }: BreatherProps) {
  const reduceMotion = useReducedMotion()
  const scale = useSharedValue(0.72)
  const [phase, setPhase] = useState<'in' | 'out'>('in')

  useEffect(() => {
    if (!reduceMotion) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1, { duration: IN_MS, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.72, { duration: OUT_MS, easing: Easing.inOut(Easing.sin) }),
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
  const glow = useAnimatedStyle(() => ({
    opacity: 0.12 + 0.3 * ((scale.value - 0.72) / 0.28),
    transform: [{ scale: scale.value * 1.12 }],
  }))

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={phase === 'in' ? 'Breathe in' : 'Breathe out'}
    >
      <View style={[styles.stage, { width: size + RING_GAP, height: size + RING_GAP }]}>
        {progress !== undefined ? (
          <View style={StyleSheet.absoluteFill}>
            <Ring
              progress={progress}
              color={Night.pink}
              size={size + RING_GAP}
              stroke={6}
            />
          </View>
        ) : null}
        <Animated.View
          style={[styles.glow, { width: size, height: size, borderRadius: size / 2 }, glow]}
        />
        <Animated.View
          style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }, circle]}
        >
          <Image
            source={CLOUD}
            style={{ width: size, height: size }}
          />
        </Animated.View>
      </View>
      <Text style={styles.label}>{phase === 'in' ? 'Breathe in' : 'Breathe out'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', backgroundColor: Night.lilacStrong },
  circle: {
    position: 'absolute',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: Colors.accent,
  },
  label: { ...Rounded, color: Colors.text, fontSize: 22, fontWeight: '900', marginTop: 14 },
})
