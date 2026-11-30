/**
 * A big, friendly answer tile: a picture on top, a word under it. Selected
 * tiles fill with their own colour. Used by the daily check-in.
 */
import { Colors, Radius, Rounded } from '@/constants/Colors'
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

interface PickTileProps {
  label: string
  color: string
  selected: boolean
  onPress: () => void
  children: React.ReactNode
}

export function PickTile({ label, color, selected, onPress, children }: PickTileProps) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {})
        onPress()
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.tile,
        selected && { backgroundColor: `${color}2E`, borderColor: color },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.art}>{children}</View>
      <Text
        style={[styles.label, selected && { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  pressed: { transform: [{ scale: 0.95 }] },
  art: { height: 34, alignItems: 'center', justifyContent: 'center' },
  label: { ...Rounded, color: Colors.textMuted, fontSize: 14, fontWeight: '800', marginTop: 8 },
})
