/**
 * A Pressable that squishes on touch and springs back, with an optional
 * haptic tap. The app's one way to make something feel pressable.
 */
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { TouchLight } from './GlassLight'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const PRESS_IN = { damping: 18, stiffness: 420, mass: 0.6 }
const RELEASE = { damping: 11, stiffness: 260, mass: 0.7 }

export type Haptic = 'light' | 'medium' | 'selection' | 'none'

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
  /** How far it squishes, 0..1. */
  scaleTo?: number
  haptic?: Haptic
  /** On glass: light spreads from the finger, clipped to this corner radius. */
  glow?: number
}

export function PressableScale({
  style,
  scaleTo = 0.96,
  haptic = 'none',
  glow,
  children,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion()
  const scale = useSharedValue(1)
  const dim = useSharedValue(1)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const lit = useSharedValue(0)
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: dim.value,
  }))

  return (
    <AnimatedPressable
      {...rest}
      // Touches land on the glass itself, so their place is measured from its corner.
      pointerEvents={glow === undefined ? rest.pointerEvents : 'box-only'}
      onPressIn={(e) => {
        if (glow !== undefined && !reduceMotion) {
          x.value = e.nativeEvent.locationX
          y.value = e.nativeEvent.locationY
          lit.value = withTiming(1, { duration: 160 })
        }
        // Reduce Motion: dim instead of squish, so the press still shows.
        if (reduceMotion) dim.value = 0.6
        else scale.value = withSpring(scaleTo, PRESS_IN)
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        dim.value = 1
        lit.value = withTiming(0, { duration: 480 })
        scale.value = reduceMotion ? 1 : withSpring(1, RELEASE)
        onPressOut?.(e)
      }}
      onPress={(e) => {
        if (haptic === 'light')
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
        else if (haptic === 'medium')
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
        else if (haptic === 'selection') void Haptics.selectionAsync().catch(() => {})
        onPress?.(e)
      }}
      style={[style, animated]}
    >
      {children}
      {glow === undefined ? null : (
        <TouchLight
          touch={{ x, y, lit }}
          radius={glow}
        />
      )}
    </AnimatedPressable>
  )
}
