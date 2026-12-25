import { Glass } from '@/components/ui/Glass'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

interface CardProps {
  children: React.ReactNode
  /** Small quiet label above the content. */
  label?: string
  style?: StyleProp<ViewStyle>
}

export function Card({ children, label, style }: CardProps) {
  const styles = useStyles(makeStyles)
  return (
    <View style={[styles.card, style]}>
      <Glass radius={Radius.lg} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {children}
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      borderRadius: Radius.lg,
      padding: 20,
    },
    label: {
      ...Rounded,
      color: colors.textFaint,
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 10,
    },
  })
