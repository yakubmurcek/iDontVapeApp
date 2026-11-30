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
} from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

const PRESS_IN = { damping: 18, stiffness: 420, mass: 0.6 }
const RELEASE = { damping: 11, stiffness: 260, mass: 0.7 }

export type Haptic = 'light' | 'medium' | 'selection' | 'none'

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>
  /** How far it squishes, 0..1. */
  scaleTo?: number
  haptic?: Haptic
}

export function PressableScale({
  style,
  scaleTo = 0.96,
  haptic = 'none',
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion()
  const scale = useSharedValue(1)
  const dim = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: dim.value,
  }))

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        // Reduce Motion: dim instead of squish, so the press still shows.
        if (reduceMotion) dim.value = 0.6
        else scale.value = withSpring(scaleTo, PRESS_IN)
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        dim.value = 1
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
    />
  )
}
