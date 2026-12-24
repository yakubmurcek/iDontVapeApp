/**
 * The night-sky gradient every screen sits on, with two soft pastel glows
 * (pink low on the left, lilac high on the right) so the night has a little
 * colour without turning loud. Render it first inside a screen's root view;
 * it fills the view and ignores touches.
 */
import { Night } from '@/constants/Colors'
import { LinearGradient } from 'expo-linear-gradient'
import React from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg'

export function Sky() {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <LinearGradient
        colors={[Night.skyTop, Night.sky, Night.skyLow, Night.ground, Night.bottom]}
        locations={[0, 0.22, 0.42, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox="0 0 100 200"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient
            id="pinkGlow"
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={Night.pink}
              stopOpacity={0.22}
            />
            <Stop
              offset="1"
              stopColor={Night.pink}
              stopOpacity={0}
            />
          </RadialGradient>
          <RadialGradient
            id="lilacGlow"
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={Night.lilacStrong}
              stopOpacity={0.2}
            />
            <Stop
              offset="1"
              stopColor={Night.lilacStrong}
              stopOpacity={0}
            />
          </RadialGradient>
          <RadialGradient
            id="peachGlow"
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={Night.peach}
              stopOpacity={0.12}
            />
            <Stop
              offset="1"
              stopColor={Night.peach}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="8"
          cy="118"
          rx="70"
          ry="48"
          fill="url(#pinkGlow)"
        />
        <Ellipse
          cx="96"
          cy="40"
          rx="62"
          ry="46"
          fill="url(#lilacGlow)"
        />
        <Ellipse
          cx="80"
          cy="182"
          rx="60"
          ry="36"
          fill="url(#peachGlow)"
        />
      </Svg>
    </View>
  )
}
