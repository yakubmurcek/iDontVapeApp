import { Colors } from '@/constants/Colors'
import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'

/** A tappable line in a settings card. */
export function LinkRow({
  title,
  onPress,
  last,
}: {
  title: string
  onPress: () => void
  last?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.linkRow,
        !last && styles.rowBorder,
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  linkRow: { paddingVertical: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  linkText: { color: Colors.text, fontSize: 16 },
})
