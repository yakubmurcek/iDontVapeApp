/**
 * The small bright things that lie on the glass: beads, discs and tubes of
 * coloured light. A smooth run of colour and a soft glow, no bevels.
 */
import { type GemColor, GEMS } from '@/constants/Gems'
import { useColors } from '@/hooks/useColors'
import { LinearGradient } from 'expo-linear-gradient'
import React from 'react'
import { type DimensionValue, StyleSheet, View, type ViewStyle } from 'react-native'

/** A thin lit edge on top and a glow in its own colour. */
export function gemShadow(color: GemColor, size: number): Pick<ViewStyle, 'boxShadow'> {
  const s = Math.max(1, size / 24)
  return {
    boxShadow: `inset 0 ${s}px ${s}px rgba(255,255,255,0.45), 0 ${2 * s}px ${7 * s}px ${GEMS[color][3]}`,
  }
}

/** Fills its parent with the colour of a gem; the parent clips or rounds it. */
export function GemFill({
  color,
  radius,
  across = false,
}: {
  color: GemColor
  radius: number
  /** Lit along a tube instead of from the top. */
  across?: boolean
}) {
  const [hi, body, foot] = GEMS[color]
  return (
    <LinearGradient
      colors={[hi, body, foot]}
      locations={across ? [0, 0.55, 1] : [0, 0.5, 1]}
      start={across ? { x: 0, y: 0 } : { x: 0.3, y: 0 }}
      end={across ? { x: 1, y: 0.2 } : { x: 0.7, y: 1 }}
      style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
    />
  )
}

/** A round gem; anything inside is centred. */
export function Gem({
  color,
  size,
  children,
  style,
}: {
  color: GemColor
  size: number
  children?: React.ReactNode
  style?: ViewStyle
}) {
  return (
    <View style={[styles.gem, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <GemFill
        color={color}
        radius={size / 2}
      />
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }, gemShadow(color, size)]} />
      {/* In its own view: a browser would draw a bare icon under the shine. */}
      {children ? <View>{children}</View> : null}
    </View>
  )
}

/** A hollow glass tube, filled with light up to `progress` (0..1). */
export function Tube({
  progress,
  color,
  height = 10,
  style,
}: {
  progress: number
  color: GemColor
  height?: number
  style?: ViewStyle
}) {
  const { dark } = useColors()
  const r = height / 2
  const width: DimensionValue = `${Math.min(100, Math.max(6, progress * 100))}%`
  return (
    <View
      style={[
        {
          height,
          borderRadius: r,
          backgroundColor: dark ? 'rgba(200,212,255,0.12)' : 'rgba(60,72,160,0.12)',
          boxShadow: dark
            ? 'inset 0 1px 2px rgba(2,6,30,0.4)'
            : 'inset 0 1px 2px rgba(40,50,130,0.14)',
        },
        style,
      ]}
    >
      <View style={{ width, height, borderRadius: r }}>
        <GemFill
          color={color}
          radius={r}
          across
        />
        <View style={[StyleSheet.absoluteFill, { borderRadius: r }, gemShadow(color, height)]} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  gem: { alignItems: 'center', justifyContent: 'center' },
})
