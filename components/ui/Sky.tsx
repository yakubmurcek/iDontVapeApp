/**
 * The night-sky gradient every screen sits on. Render it first inside a
 * screen's root view; it fills the view and ignores touches.
 */
import { Night } from '@/constants/Colors'
import { LinearGradient } from 'expo-linear-gradient'
import React from 'react'
import { StyleSheet } from 'react-native'

export function Sky() {
  return (
    <LinearGradient
      colors={[Night.skyTop, Night.sky, Night.skyLow, Night.ground, Night.bottom]}
      locations={[0, 0.22, 0.42, 0.62, 1]}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  )
}
