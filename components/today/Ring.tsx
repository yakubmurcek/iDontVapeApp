/**
 * A small circular progress ring with something (an icon) in the middle.
 * The arc fills from empty to `progress` just after the screen lands.
 */
import { useColors } from '@/hooks/useColors'
import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

interface RingProps {
  /** 0..1 */
  progress: number
  color: string
  size?: number
  stroke?: number
  children?: React.ReactNode
}

export function Ring({ progress, color, size = 64, stroke = 7, children }: RingProps) {
  const colors = useColors()
  const reduceMotion = useReducedMotion()
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const shown = useSharedValue(reduceMotion ? clamped : 0)
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r

  useEffect(() => {
    shown.value = reduceMotion
      ? clamped
      : withDelay(350, withTiming(clamped, { duration: 1000, easing: Easing.out(Easing.cubic) }))
  }, [clamped, reduceMotion, shown])

  const arc = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - shown.value),
  }))

  return (
    <View style={{ width: size, height: size }}>
      <Svg
        width={size}
        height={size}
        style={{ transform: [{ rotate: '-90deg' }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.track}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={arc}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
})
