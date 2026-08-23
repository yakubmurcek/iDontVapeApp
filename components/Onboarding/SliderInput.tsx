/**
 * SliderInput - Styled slider for onboarding inputs
 *
 * Thumb-friendly: the full track is the touch target (not just the thumb),
 * tapping anywhere jumps the thumb there, and dragging follows the finger.
 * Visual press feedback (thumb scales up, glow intensifies) and a light
 * haptic tick on every value change match the iOS UISlider feel.
 */

import { Colors } from '@/constants/Colors'
import * as Haptics from 'expo-haptics'
import { LinearGradient } from 'expo-linear-gradient'
import React, { useRef } from 'react'
import { Dimensions, StyleSheet, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const SLIDER_WIDTH = SCREEN_WIDTH - 80
const THUMB_SIZE = 28
// Full height of the tappable slider area. 48dp matches the Material minimum
// and exceeds Apple's 44pt minimum, so the thumb is easy to grab and the
// empty space around the track still picks up taps.
const HIT_SLOP_HEIGHT = 48

type ScaleType = 'linear' | 'logarithmic'

interface SliderInputProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  formatValue?: (value: number) => string
  label?: string
  /** Scale type: 'linear' (default) or 'logarithmic' (spreads out smaller values) */
  customValueToPosition?: (value: number, min: number, max: number) => number
  customPositionToValue?: (position: number, min: number, max: number) => number
  scale?: ScaleType
}

// Power factor for non-linear scaling (0.5 = square root, gentler than log)
const SCALE_POWER = 0.5

// Convert value to slider position (0-1) based on scale
const valueToPosition = (
  value: number,
  min: number,
  max: number,
  scale: ScaleType,
  customScaler?: (value: number, min: number, max: number) => number,
): number => {
  if (customScaler) {
    return customScaler(value, min, max)
  }
  if (scale === 'logarithmic') {
    // Use power scale (square root) - gentler than pure logarithmic
    // This gives more space to smaller values without being too extreme
    const normalized = (value - min) / (max - min)
    return Math.pow(normalized, SCALE_POWER)
  }
  // Linear scale
  return (value - min) / (max - min)
}

// Convert slider position (0-1) to value based on scale
const positionToValue = (
  position: number,
  min: number,
  max: number,
  scale: ScaleType,
  customScaler?: (position: number, min: number, max: number) => number,
): number => {
  if (customScaler) {
    return customScaler(position, min, max)
  }
  if (scale === 'logarithmic') {
    // Inverse of power scale (square root)
    const normalized = Math.pow(position, 1 / SCALE_POWER)
    return min + normalized * (max - min)
  }
  // Linear scale
  return min + position * (max - min)
}

export function SliderInput({
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue,
  label,
  scale = 'linear',
  customValueToPosition,
  customPositionToValue,
}: SliderInputProps) {
  const progress = valueToPosition(value, min, max, scale, customValueToPosition)
  const translateX = useSharedValue(progress * (SLIDER_WIDTH - THUMB_SIZE))
  const startX = useSharedValue(0)
  const pressed = useSharedValue(0)

  // Track the last value we reported via onChange so we (a) don't fire
  // onChange or a haptic on no-op gesture frames, and (b) can skip the
  // spring in the value-watching effect when the change came from our own
  // gesture (not from an external prop update) — otherwise the spring would
  // fight the drag and cause jitter.
  const lastReportedValueRef = useRef(value)

  React.useEffect(() => {
    if (value === lastReportedValueRef.current) return
    const newProgress = valueToPosition(value, min, max, scale, customValueToPosition)
    translateX.value = withSpring(newProgress * (SLIDER_WIDTH - THUMB_SIZE), {
      damping: 20,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, min, max, scale, customValueToPosition])

  const updateValue = (x: number) => {
    const clampedX = Math.max(0, Math.min(x, SLIDER_WIDTH - THUMB_SIZE))
    const position = clampedX / (SLIDER_WIDTH - THUMB_SIZE)
    const rawValue = positionToValue(position, min, max, scale, customPositionToValue)

    // If customPositionToValue is used, we assume it handles stepping/snapping internally if needed
    // Otherwise we apply the generic step
    let finalValue = rawValue
    if (!customPositionToValue) {
      const steppedValue = Math.round(rawValue / step) * step
      finalValue = Math.max(min, Math.min(max, steppedValue))
    }

    if (finalValue === lastReportedValueRef.current) return
    lastReportedValueRef.current = finalValue
    onChange(finalValue)
    Haptics.selectionAsync().catch(() => {})
  }

  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((event) => {
      // Tap-to-jump: move the thumb to wherever the user touched, then
      // start the drag from there. With minDistance(0) the gesture fires
      // immediately on touch, so a quick tap is a jump and a sustained
      // touch becomes a drag.
      const newX = Math.max(0, Math.min(event.x - THUMB_SIZE / 2, SLIDER_WIDTH - THUMB_SIZE))
      translateX.value = newX
      startX.value = newX
      pressed.value = withTiming(1, { duration: 100 })
      runOnJS(updateValue)(newX)
    })
    .onUpdate((event) => {
      const newX = startX.value + event.translationX
      const clampedX = Math.max(0, Math.min(newX, SLIDER_WIDTH - THUMB_SIZE))
      translateX.value = clampedX
      runOnJS(updateValue)(clampedX)
    })
    .onFinalize(() => {
      pressed.value = withTiming(0, { duration: 150 })
    })

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { scale: 1 + pressed.value * 0.15 }],
    shadowOpacity: 0.6 + pressed.value * 0.3,
    shadowRadius: 10 + pressed.value * 6,
  }))

  const fillStyle = useAnimatedStyle(() => ({
    width: translateX.value + THUMB_SIZE / 2,
  }))

  const displayValue = formatValue ? formatValue(value) : String(value)

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}

      <Text style={styles.value}>{displayValue}</Text>

      <GestureDetector gesture={panGesture}>
        {/* adjustable + increment/decrement: the pan gesture is invisible to
            VoiceOver and this slider is the only input on three mandatory
            onboarding steps, so swipe up/down must move the value too. */}
        <View
          style={styles.sliderContainer}
          // On new-arch iOS only the accessible prop maps to the accessibility
          // trait, so without it VoiceOver never focuses this element and the
          // adjustable actions below are unreachable.
          accessible={true}
          accessibilityRole="adjustable"
          accessibilityLabel={label ? `${label}: ${displayValue}` : displayValue}
          accessibilityValue={{ min, max, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => {
            // Step in raw value space clamped to [min, max]: the custom scale
            // mappers make position-space steps nontrivial. Update the
            // reported-value ref here too: the drag math starts from it, so
            // leaving it stale would make the next drag jump from the old
            // value. The value-watching effect skips when the ref matches the
            // incoming value, so we spring the thumb ourselves with that
            // effect's exact config.
            const delta = event.nativeEvent.actionName === 'increment' ? step : -step
            const next = Math.max(min, Math.min(max, value + delta))
            if (next === value) return
            lastReportedValueRef.current = next
            translateX.value = withSpring(
              valueToPosition(next, min, max, scale, customValueToPosition) *
                (SLIDER_WIDTH - THUMB_SIZE),
              { damping: 20 },
            )
            onChange(next)
          }}
        >
          {/* Track */}
          <View style={styles.track}>
            <Animated.View style={[styles.trackFill, fillStyle]}>
              <LinearGradient
                colors={Colors.recoveryGradient as [string, string]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>

          {/* Thumb — pointerEvents="none" so touches pass through to the
              GestureDetector on the container. */}
          <Animated.View
            style={[styles.thumb, thumbStyle]}
            pointerEvents="none"
          >
            <View style={styles.thumbInner} />
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Min/Max labels */}
      <View style={styles.rangeLabels}>
        <Text style={styles.rangeLabel}>{formatValue ? formatValue(min) : min}</Text>
        <Text style={styles.rangeLabel}>{formatValue ? formatValue(max) : max}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: SLIDER_WIDTH,
    alignSelf: 'center',
  },
  label: {
    fontSize: 14,
    color: Colors.subtleText,
    textAlign: 'center',
    marginBottom: 8,
  },
  value: {
    fontSize: 48,
    fontWeight: '700',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 24,
  },
  sliderContainer: {
    width: SLIDER_WIDTH,
    height: HIT_SLOP_HEIGHT,
    justifyContent: 'center',
  },
  track: {
    width: SLIDER_WIDTH,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: Colors.neonCyan,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.neonCyan,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 5,
  },
  thumbInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.spaceCharcoal,
  },
  rangeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  rangeLabel: {
    fontSize: 12,
    color: Colors.subtleText,
  },
})
