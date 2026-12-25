/**
 * One quiet row: a name and its current value. A tap opens the controls under
 * it, so a screen of settings reads as a short list and not as a form.
 */
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { ChevronDown } from 'lucide-react-native'
import React from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

interface FoldProps {
  title: string
  /** What it is set to now. */
  value: string
  open: boolean
  onToggle: () => void
  last?: boolean
  children: React.ReactNode
}

export function Fold({ title, value, open, onToggle, last = false, children }: FoldProps) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  // Large text: the value goes under the title instead of being squeezed out.
  const stacked = useWindowDimensions().fontScale > 1.35
  return (
    <View style={!last && styles.border}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <View style={[styles.words, stacked && styles.stacked]}>
          <Text style={styles.title}>{title}</Text>
          <Text
            style={[styles.value, stacked && styles.valueStacked]}
            numberOfLines={1}
          >
            {value}
          </Text>
        </View>
        <View style={open && styles.flipped}>
          <ChevronDown
            size={18}
            color={colors.textFaint}
          />
        </View>
      </Pressable>
      {open ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          style={styles.body}
        >
          {children}
        </Animated.View>
      ) : null}
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    border: { borderBottomWidth: 1, borderBottomColor: colors.border },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54 },
    words: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 2, paddingVertical: 10 },
    title: { color: colors.text, fontSize: 16 },
    value: {
      ...Rounded,
      flex: 1,
      color: colors.textMuted,
      fontSize: 15,
      fontWeight: '600',
      textAlign: 'right',
    },
    valueStacked: { flex: 0, textAlign: 'left' },
    flipped: { transform: [{ rotate: '180deg' }] },
    body: { paddingTop: 4, paddingBottom: 18 },
  })
