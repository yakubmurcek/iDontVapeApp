/**
 * The sky every screen sits on, with three soft glows so it has a little colour
 * without turning loud. It follows the light outside (hooks/useDaylight.ts):
 * blue by day, warm at dawn and dusk, and really dark at night. Render it first
 * inside a screen's root view; it fills the view and ignores touches.
 */
import { SKIES } from '@/constants/Skies'
import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'
import { LinearGradient } from 'expo-linear-gradient'
import React from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg'

/** Low on the left, high on the right, at the foot. */
const PLACES = [
  { cx: 8, cy: 118, rx: 70, ry: 48 },
  { cx: 96, cy: 40, rx: 62, ry: 46 },
  { cx: 80, cy: 182, rx: 60, ry: 36 },
]

/** `light`: always this one, for a picture that must not change with the hour. */
export function Sky({ light }: { light?: Light }) {
  const now = useDaylight()
  const shown = light ?? now
  const c = SKIES[shown]
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <LinearGradient
        colors={[c.top, c.sky, c.low, c.ground, c.bottom]}
        locations={[0, 0.22, 0.42, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox="0 0 100 200"
        preserveAspectRatio="none"
      >
        <Defs>
          {c.glows.map((g, i) => (
            <RadialGradient
              key={i}
              id={`${shown}Glow${i}`}
              cx="50%"
              cy="50%"
              r="50%"
            >
              <Stop
                offset="0"
                stopColor={g.color}
                stopOpacity={g.opacity}
              />
              <Stop
                offset="1"
                stopColor={g.color}
                stopOpacity={0}
              />
            </RadialGradient>
          ))}
        </Defs>
        {PLACES.map((p, i) => (
          <Ellipse
            key={i}
            {...p}
            fill={`url(#${shown}Glow${i})`}
          />
        ))}
      </Svg>
    </View>
  )
}
