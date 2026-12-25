/**
 * The air every screen sits in: a bright sky full of drifting cloud by day, warm
 * at dawn and dusk, dark at night (hooks/useDaylight.ts). Render it first inside
 * a screen's root view; it fills the view and ignores touches.
 */
import { AIR } from '@/constants/Air'
import { useDaylight } from '@/hooks/useDaylight'
import { LinearGradient } from 'expo-linear-gradient'
import React, { memo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'

import { Cloudscape } from './Cloudscape'

/** Kept as it is while its screen counts seconds. */
export const Sky = memo(function Sky({
  open = false,
  scrollY,
  active = true,
}: {
  /** Under the open sky, with a scene at the top, instead of inside the cloud. */
  open?: boolean
  /** The banks slide a little with the list over them. */
  scrollY?: SharedValue<number>
  active?: boolean
}) {
  const air = AIR[useDaylight()]
  const { width, height } = useWindowDimensions()
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <LinearGradient
        colors={open ? air.open : air.inside}
        locations={open ? [0, 0.2, 0.52, 1] : [0, 0.3, 0.65, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Cloudscape
        width={width}
        height={height}
        scrollY={scrollY}
        opacity={air.clouds}
        low={open}
        active={active}
      />
    </View>
  )
})
