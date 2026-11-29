/**
 * The hero: the day counter inside a slow breathing ring. The ring swells and
 * settles on a 4 second in / 6 second out rhythm, the same pace as the SOS
 * breathing, so the home screen itself is calming to look at.
 *
 * Reduce Motion: the ring stays still.
 */
import { Colors, TABULAR } from '@/constants/Colors'
import React, { useEffect } from 'react'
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
import Svg, { Circle } from 'react-native-svg'

interface BreathingRingProps {
  size?: number
  /** Progress toward the next stage, 0..1. Drawn as the bright arc. */
  progress: number
  big: string
  caption: string
  sub?: string
}

export function BreathingRing({ size = 260, progress, big, caption, sub }: BreathingRingProps) {
  const reduceMotion = useReducedMotion()
  const breath = useSharedValue(0)

  useEffect(() => {
    if (reduceMotion) return
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    )
  }, [breath, reduceMotion])

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + breath.value * 0.45,
    transform: [{ scale: 0.94 + breath.value * 0.1 }],
  }))

  const stroke = 10
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(1, progress))

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`${big} ${caption}${sub ? `, ${sub}` : ''}`}
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.glow, { borderRadius: size / 2 }, glowStyle]}
      />
      <Svg
        width={size}
        height={size}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={Colors.surfaceRaised}
          strokeWidth={stroke}
          fill={Colors.bg}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={Colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text
          style={[styles.big, TABULAR]}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {big}
        </Text>
        <Text style={styles.caption}>{caption}</Text>
        {sub ? <Text style={[styles.sub, TABULAR]}>{sub}</Text> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  glow: { backgroundColor: Colors.accentGlow },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  big: { color: Colors.text, fontSize: 76, fontWeight: '700', letterSpacing: -2 },
  caption: { color: Colors.textMuted, fontSize: 17, fontWeight: '500', marginTop: -4 },
  sub: { color: Colors.textFaint, fontSize: 14, marginTop: 8 },
})
