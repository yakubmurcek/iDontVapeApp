import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { ChevronRight } from 'lucide-react-native'
import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'

/** A tappable line in a card. */
export function LinkRow({
  title,
  onPress,
  last,
}: {
  title: string
  onPress: () => void
  last?: boolean
}) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, !last && styles.border, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.text}>{title}</Text>
      <ChevronRight
        size={18}
        color={colors.textFaint}
      />
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
    border: { borderBottomWidth: 1, borderBottomColor: colors.border },
    text: { flex: 1, color: colors.text, fontSize: 16 },
  })
