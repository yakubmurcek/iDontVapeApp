import { Colors, Radius, Rounded } from '@/constants/Colors'
import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

interface CardProps {
  children: React.ReactNode
  /** Small quiet label above the content. */
  label?: string
  style?: StyleProp<ViewStyle>
}

export function Card({ children, label, style }: CardProps) {
  return (
    <View style={[styles.card, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 20,
  },
  label: {
    ...Rounded,
    color: Colors.textFaint,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
})
