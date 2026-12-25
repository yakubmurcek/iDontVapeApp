/** One setting as a picture and its value; a tap opens its controls under the row. */
import { Glass } from '@/components/ui/Glass'
import { PressableScale } from '@/components/ui/PressableScale'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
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
  const styles = useStyles(makeStyles)
  const stacked = useStacked()
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.96}
      glow={Radius.lg}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${spoken ?? value}`}
      accessibilityState={{ expanded: open }}
      accessibilityHint="Shows the controls to change it"
      style={[styles.tile, !stacked && styles.cell, open && styles.open]}
    >
      <Glass
        radius={Radius.lg}
        kind="control"
      />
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
  const styles = useStyles(makeStyles)
  const stacked = useStacked()
  return (
    <>
      <View style={[styles.row, stacked && styles.stacked]}>{children}</View>
      {controls ? (
        <View style={styles.controls}>
          <Glass radius={Radius.lg} />
          {controls}
        </View>
      ) : null}
    </>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: 12, marginTop: 12 },
    stacked: { flexDirection: 'column' },
    cell: { flexGrow: 1, flexBasis: 0 },
    tile: {
      borderRadius: Radius.lg,
      padding: 16,
    },
    open: { outlineWidth: 2, outlineColor: colors.accent },
    picture: { height: 52, justifyContent: 'center', alignItems: 'flex-start', marginBottom: 14 },
    value: { ...Rounded, color: colors.text, fontSize: 18, fontWeight: '800' },
    label: { color: colors.textFaint, fontSize: 14, marginTop: 2 },
    controls: {
      marginTop: 12,
      padding: 16,
      borderRadius: Radius.lg,
    },
  })
