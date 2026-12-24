/**
 * Paced breathing: 4 seconds in, 6 out. The cloud breathes with you: it
 * swells with closed eyes as you breathe in and blows out through a small "o"
 * as you breathe out, over a soft glow, with a label under it. Longer
 * out-breaths are the usual advice for calming down.
 * Reduce Motion: the cloud stays still and only its face and the label change.
 */
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { Ring } from '@/components/today/Ring'
import { Colors, Night, Rounded } from '@/constants/Colors'
import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg'

/** Room between the cloud and the time ring. */
const RING_GAP = 56

const IN_MS = 4000
const OUT_MS = 6000

interface BreatherProps {
  size?: number
  /** 0..1: draws a ring around the cloud that fills as time passes. */
  progress?: number
  /** Shown inside the ring, above the cloud (the time left). */
  top?: React.ReactNode
  /** Drawn over the ring's foot and under the words (the front wave). */
  front?: React.ReactNode
}

/** Lifts and tips the cloud a little, as if it floats on the waves. */
function Riding({ children }: { children: React.ReactNode }) {
  const still = useReducedMotion()
  const swell = useSharedValue(0)
  useEffect(() => {
    if (still) return
    swell.value = withRepeat(
      withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    )
    return () => cancelAnimation(swell)
  }, [still, swell])
  const ride = useAnimatedStyle(() => ({
    transform: [
      { translateY: -7 * swell.value },
      { rotate: `${still ? 0 : -3 + 6 * swell.value}deg` },
    ],
  }))
  return <Animated.View style={ride}>{children}</Animated.View>
}

export function Breather({ size = 180, progress, top, front }: BreatherProps) {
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
    opacity: 0.25 + 0.5 * ((scale.value - 0.72) / 0.28),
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
        <Animated.View style={[styles.glow, { width: size * 1.3, height: size * 1.3 }, glow]}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
          >
            <Defs>
              <RadialGradient
                id="breath"
                cx="50%"
                cy="50%"
                r="50%"
              >
                <Stop
                  offset="0"
                  stopColor={Night.lilac}
                  stopOpacity={1}
                />
                <Stop
                  offset="0.55"
                  stopColor={Night.lilacStrong}
                  stopOpacity={0.55}
                />
                <Stop
                  offset="1"
                  stopColor={Night.lilacStrong}
                  stopOpacity={0}
                />
              </RadialGradient>
            </Defs>
            <Circle
              cx="50"
              cy="50"
              r="50"
              fill="url(#breath)"
            />
          </Svg>
        </Animated.View>
        {top ? <View style={styles.top}>{top}</View> : null}
        <Animated.View style={[top ? { marginTop: size * 0.2 } : null, circle]}>
          <Riding>
            <CloudBuddy
              size={size * 1.05}
              mood={phase === 'in' ? 'breatheIn' : 'breatheOut'}
              float={false}
              glances={false}
            />
          </Riding>
        </Animated.View>
      </View>
      {front}
      <Text style={styles.label}>{phase === 'in' ? 'Breathe in' : 'Breathe out'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 26, alignSelf: 'center' },
  glow: { position: 'absolute' },
  label: { ...Rounded, color: Colors.text, fontSize: 22, fontWeight: '900', marginTop: 18 },
})
