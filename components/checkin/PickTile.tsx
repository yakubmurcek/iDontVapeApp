/**
 * A big, friendly answer tile: a picture on top, a word under it. Selected
 * tiles light up: white by day, where a tint of a dark word turns grey, and
 * their own colour at night. Used by the daily check-in.
 */
import { glassRim } from '@/components/ui/Glass'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { PressableScale } from '@/components/ui/PressableScale'
import React, { useEffect, useRef } from 'react'
import { StyleSheet, Text } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated'

interface PickTileProps {
  label: string
  color: string
  selected: boolean
  onPress: () => void
  children: React.ReactNode
}

export function PickTile({ label, color, selected, onPress, children }: PickTileProps) {
  const styles = useStyles(makeStyles)
  const colors = useColors()
  // The picture hops when the tile gets picked.
  const reduceMotion = useReducedMotion()
  const hop = useSharedValue(0)
  const was = useRef(selected)
  useEffect(() => {
    if (selected && !was.current && !reduceMotion) {
      hop.value = withSequence(
        withSpring(-8, { damping: 8, stiffness: 600, mass: 0.4 }),
        withSpring(0, { damping: 7, stiffness: 260 }),
      )
    }
    was.current = selected
  }, [selected, reduceMotion, hop])
  const hopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hop.value }, { scale: 1 + -hop.value / 40 }],
  }))

  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.92}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={label}
      style={[
        styles.tile,
        selected && {
          backgroundColor: colors.dark ? `${color}2E` : colors.picked,
          borderColor: color,
        },
      ]}
    >
      <Animated.View style={[styles.art, hopStyle]}>{children}</Animated.View>
      <Text
        style={[styles.label, selected && { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </PressableScale>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    tile: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 4,
      borderRadius: Radius.md,
      borderWidth: 1.5,
      borderColor: 'transparent',
      backgroundColor: colors.surface,
      ...glassRim(colors.dark),
    },
    art: { height: 34, alignItems: 'center', justifyContent: 'center' },
    label: { ...Rounded, color: colors.textMuted, fontSize: 14, fontWeight: '800', marginTop: 8 },
  })
