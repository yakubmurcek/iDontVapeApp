/**
 * What hangs in Today's sky: at night the moon in its real phase, by day a soft
 * sun. At dawn and dusk the painting's own light is enough. Decoration only.
 */
import { useDaylight } from '@/hooks/useDaylight'
import { moonPath, moonPhase } from '@/utils/daylight'
import React from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg'

const SIZE = 120
const MOON_R = 15
/** Its seas, so a full moon does not read as a plain dot. */
const MOON_SEAS = [
  { cx: -5, cy: -4, r: 4 },
  { cx: 4.5, cy: -6, r: 2.4 },
  { cx: 3, cy: 4.5, r: 3.4 },
  { cx: -5.5, cy: 6, r: 2 },
]

export function SkyLight() {
  const light = useDaylight()
  const { fontScale } = useWindowDimensions()
  // Large text needs the whole width.
  if (fontScale > 1.3 || (light !== 'night' && light !== 'day')) return null
  const night = light === 'night'
  const color = night ? '#C9D4FF' : '#FFF3CF'
  return (
    <View
      pointerEvents="none"
      style={styles.place}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width={SIZE}
        height={SIZE}
        viewBox="-60 -60 120 120"
      >
        <Defs>
          <RadialGradient
            id={`skyLight-${light}`}
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={color}
              stopOpacity={night ? 0.3 : 0.75}
            />
            <Stop
              offset="0.35"
              stopColor={color}
              stopOpacity={night ? 0.1 : 0.22}
            />
            <Stop
              offset="1"
              stopColor={color}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>
        <Circle
          r="60"
          fill={`url(#skyLight-${light})`}
        />
        {night ? (
          <G rotation={-18}>
            <Circle
              r={MOON_R}
              fill="#26335F"
            />
            <Path
              d={moonPath(moonPhase(new Date()), MOON_R)}
              fill="#F4F2E8"
            />
            {MOON_SEAS.map((m, i) => (
              <Circle
                key={i}
                {...m}
                fill="#6C78A8"
                fillOpacity={0.22}
              />
            ))}
          </G>
        ) : (
          <Circle
            r="12"
            fill="#FFF8E2"
          />
        )}
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  place: { position: 'absolute', right: -36, top: -32 },
})
