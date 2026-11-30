import { Colors, Radius, Rounded } from '@/constants/Colors'
import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

interface CardProps {
  children: React.ReactNode
  /** Small caps label above the content. */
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
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
  },
  label: {
    ...Rounded,
    color: Colors.textFaint,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
})
