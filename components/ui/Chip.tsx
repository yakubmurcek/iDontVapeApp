import { glassRim } from '@/components/ui/Glass'
import { PressableScale } from '@/components/ui/PressableScale'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import React, { useEffect, useRef } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated'

interface ChipProps {
  label: string
  selected: boolean
  onPress: () => void
  /** Multi-select chips read as checkboxes to VoiceOver; single-select as radios. */
  kind?: 'checkbox' | 'radio'
  style?: StyleProp<ViewStyle>
  /** Style for the outer wrapper (width in a grid). */
  containerStyle?: StyleProp<ViewStyle>
  /** Small picture before the label. */
  icon?: React.ReactNode
  /** Smaller second line under the label (e.g. a time range). */
  sub?: string
}

/** A pill answer. Squishes on touch and gives a small pop when it turns on. */
export function Chip({
  label,
  selected,
  onPress,
  kind = 'checkbox',
  style,
  containerStyle,
  icon,
  sub,
}: ChipProps) {
  const styles = useStyles(makeStyles)
  const reduceMotion = useReducedMotion()
  const pop = useSharedValue(1)
  const wasSelected = useRef(selected)

  useEffect(() => {
    if (selected && !wasSelected.current && !reduceMotion) {
      pop.value = withSequence(
        withSpring(1.08, { damping: 10, stiffness: 500, mass: 0.5 }),
        withSpring(1, { damping: 9, stiffness: 240 }),
      )
    }
    wasSelected.current = selected
  }, [selected, reduceMotion, pop])

  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))

  const text = (
    <View style={sub ? styles.stack : undefined}>
      <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
      {sub ? <Text style={[styles.sub, selected && styles.subSelected]}>{sub}</Text> : null}
    </View>
  )

  return (
    <Animated.View style={[popStyle, containerStyle]}>
      <PressableScale
        onPress={onPress}
        haptic="selection"
        scaleTo={0.93}
        accessibilityRole={kind}
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={sub ? `${label}, ${sub}` : label}
        style={[styles.chip, sub && styles.tall, selected && styles.selected, style]}
      >
        {icon ? (
          <View style={styles.withIcon}>
            {icon}
            {text}
          </View>
        ) : (
          text
        )}
      </PressableScale>
    </Animated.View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    chip: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: Radius.pill,
      borderWidth: 1,
      // Only the picked one gets an outline.
      borderColor: 'transparent',
      backgroundColor: colors.surface,
      ...glassRim(colors.dark),
      alignItems: 'center',
      justifyContent: 'center',
    },
    tall: { borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 12 },
    selected: { backgroundColor: colors.accentDim, borderColor: colors.accent },
    withIcon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    stack: { alignItems: 'center' },
    text: { ...Rounded, color: colors.textMuted, fontSize: 15, fontWeight: '600' },
    textSelected: { color: colors.accent, fontWeight: '800' },
    sub: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
    subSelected: { color: colors.accent },
  })
