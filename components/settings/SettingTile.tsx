/** One setting as a picture and its value; a tap opens its controls under the row. */
import { PressableScale } from '@/components/ui/PressableScale'
import { Colors, Radius, Rounded } from '@/constants/Colors'
import React from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'

/** Large text: one tile per row. */
const useStacked = () => useWindowDimensions().fontScale > 1.15

interface SettingTileProps {
  picture: React.ReactNode
  label: string
  value: string
  /** Fuller wording for VoiceOver, when the value on screen is shortened. */
  spoken?: string
  open: boolean
  onPress: () => void
}

export function SettingTile({ picture, label, value, spoken, open, onPress }: SettingTileProps) {
  const stacked = useStacked()
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${spoken ?? value}`}
      accessibilityState={{ expanded: open }}
      accessibilityHint="Shows the controls to change it"
      style={[styles.tile, !stacked && styles.cell, open && styles.open]}
    >
      <View style={styles.picture}>{picture}</View>
      <Text
        style={styles.value}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  )
}

/** Two tiles side by side (one under the other at large text), their controls below. */
export function SettingRow({
  children,
  controls,
}: {
  children: React.ReactNode
  controls?: React.ReactNode
}) {
  const stacked = useStacked()
  return (
    <>
      <View style={[styles.row, stacked && styles.stacked]}>{children}</View>
      {controls ? <View style={styles.controls}>{controls}</View> : null}
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  stacked: { flexDirection: 'column' },
  cell: { flexGrow: 1, flexBasis: 0 },
  tile: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: 16,
  },
  open: { borderColor: Colors.accent },
  picture: { height: 52, justifyContent: 'center', alignItems: 'flex-start', marginBottom: 14 },
  value: { ...Rounded, color: Colors.text, fontSize: 18, fontWeight: '800' },
  label: { color: Colors.textFaint, fontSize: 14, marginTop: 2 },
  controls: {
    marginTop: 12,
    padding: 16,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
})
