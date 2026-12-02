/**
 * The cloud as a companion anywhere in the app: the faceless cloud art cropped
 * to the cloud, with its live face (CloudFace). It floats and breathes on its
 * own, and a tap makes it giggle and hop. Unlike the Today hero it has no rock
 * or backdrop behind it, so it may tilt and squash freely.
 *
 * `mood` is what the screen wants it to feel; a tap borrows the face for a
 * moment and then gives it back.
 */
import * as Haptics from 'expo-haptics'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Image, Pressable, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { CloudFace } from './CloudFace'
import { ART_SIZE, type CloudMood } from './faceShapes'

const BODY = require('@/assets/images/cloud/cloud-body-blank.png')
/** The cloud's box inside the art (alpha bounding box). */
const CROP = { left: 180, top: 72, width: 474, height: 300 } as const
const GIGGLE_MS = 1300

export function CloudBuddy({
  size,
  mood = 'calm',
  style,
  onPress,
  float = true,
}: {
  /** Width in points; height follows the cloud's shape. */
  size: number
  mood?: CloudMood
  style?: StyleProp<ViewStyle>
  onPress?: () => void
  float?: boolean
}) {
  const still = useReducedMotion()
  const height = (size * CROP.height) / CROP.width
  const scale = size / CROP.width

  const bob = useSharedValue(0)
  const pop = useSharedValue(0)
  const tilt = useSharedValue(0)
  const [override, setOverride] = useState<CloudMood | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  useEffect(() => {
    if (still || !float) return
    bob.value = withRepeat(
      withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    )
    return () => {
      cancelAnimation(bob)
      bob.value = 0
    }
  }, [bob, float, still])

  const onTap = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress?.()
    setOverride('giggle')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setOverride(null), GIGGLE_MS)
    if (still) return
    pop.value = withSequence(
      withTiming(1, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(0, { stiffness: 180, damping: 7, mass: 0.7 }),
    )
    tilt.value = withSequence(
      withTiming(1, { duration: 120 }),
      withTiming(-1, { duration: 160 }),
      withSpring(0, { stiffness: 160, damping: 8 }),
    )
  }, [onPress, pop, still, tilt])

  const body = useAnimatedStyle(() => ({
    transform: [
      { translateY: -4 * bob.value - 10 * Math.max(0, -pop.value) },
      { rotate: `${4 * tilt.value}deg` },
      { scaleX: 1 + 0.012 * bob.value + 0.08 * pop.value },
      { scaleY: 1 - 0.012 * bob.value - 0.1 * pop.value },
    ],
  }))

  return (
    <Pressable
      onPress={onTap}
      style={[{ width: size, height }, style]}
      accessibilityRole="image"
      accessibilityLabel="Your cloud"
    >
      <Animated.View style={[{ width: size, height, transformOrigin: 'center bottom' }, body]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: -CROP.left * scale,
            top: -CROP.top * scale,
            width: ART_SIZE.width * scale,
            height: ART_SIZE.height * scale,
          }}
        >
          <Image
            source={BODY}
            style={{ width: ART_SIZE.width * scale, height: ART_SIZE.height * scale }}
          />
          <CloudFace
            mood={override ?? mood}
            still={still}
          />
        </Animated.View>
      </Animated.View>
    </Pressable>
  )
}
