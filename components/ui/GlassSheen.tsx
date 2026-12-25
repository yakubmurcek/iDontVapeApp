/**
 * What makes a pane read as real glass, drawn once per pane: a rim that splits
 * the light into faint colours, a bloom where the sun hits the corner and a
 * tinted one where it leaves.
 */
import React, { useId, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'

const RIM = {
  bright: [
    ['0', '#FFFFFF', 1],
    ['0.28', '#FFE3F1', 0.95],
    ['0.46', '#FFFFFF', 0.4],
    ['0.62', '#BFE6FF', 0.75],
    ['0.82', '#D9CCFF', 0.9],
    ['1', '#FFFFFF', 1],
  ],
  dark: [
    ['0', '#E4EAFF', 0.85],
    ['0.28', '#FFC9E4', 0.42],
    ['0.48', '#AEBBFF', 0.14],
    ['0.66', '#9FDCFF', 0.32],
    ['0.84', '#C7B8FF', 0.5],
    ['1', '#E4EAFF', 0.6],
  ],
} as const

export function GlassSheen({ radius, dark }: { radius: number; dark: boolean }) {
  // Ids are shared by the whole page in a browser.
  const id = useId().replace(/\W/g, '')
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout
        setBox((b) => (b && b.w === w && b.h === h ? b : { w, h }))
      }}
    >
      {box ? (
        <Svg
          width={box.w}
          height={box.h}
        >
          <Defs>
            <LinearGradient
              id={`rim${id}`}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              {RIM[dark ? 'dark' : 'bright'].map(([at, color, opacity]) => (
                <Stop
                  key={at}
                  offset={at}
                  stopColor={color}
                  stopOpacity={opacity}
                />
              ))}
            </LinearGradient>
            <RadialGradient
              id={`sun${id}`}
              cx="0.08"
              cy="0"
              rx="0.7"
              ry="0.9"
              fx="0.08"
              fy="0"
            >
              <Stop
                offset="0"
                stopColor="#FFFFFF"
                stopOpacity={dark ? 0.08 : 0.75}
              />
              <Stop
                offset="1"
                stopColor="#FFFFFF"
                stopOpacity={0}
              />
            </RadialGradient>
            <RadialGradient
              id={`out${id}`}
              cx="1"
              cy="1"
              rx="0.75"
              ry="0.95"
              fx="1"
              fy="1"
            >
              <Stop
                offset="0"
                stopColor={dark ? '#B79CFF' : '#FFC4E4'}
                stopOpacity={dark ? 0.08 : 0.42}
              />
              <Stop
                offset="0.5"
                stopColor={dark ? '#7FB4FF' : '#C9E4FF'}
                stopOpacity={dark ? 0.05 : 0.22}
              />
              <Stop
                offset="1"
                stopColor="#FFFFFF"
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          {[`sun${id}`, `out${id}`].map((fill) => (
            <Rect
              key={fill}
              width={box.w}
              height={box.h}
              rx={radius}
              fill={`url(#${fill})`}
            />
          ))}
          <Rect
            x={0.75}
            y={0.75}
            width={Math.max(0, box.w - 1.5)}
            height={Math.max(0, box.h - 1.5)}
            rx={Math.min(radius, box.h / 2) - 0.75}
            fill="none"
            stroke={`url(#rim${id})`}
            strokeWidth={1.5}
          />
        </Svg>
      ) : null}
    </View>
  )
}
