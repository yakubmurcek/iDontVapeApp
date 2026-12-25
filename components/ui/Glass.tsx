/**
 * The glass everything is written on: it blurs the clouds behind it, is milky
 * where the light falls in and clear in the middle, and catches the light along
 * its rim. Put it first inside a view; it fills that view, corners and all.
 *
 * - `card`: holds words, so it is the milkiest.
 * - `control`: something to press. On iOS 26 this is Apple's Liquid Glass, which
 *   Apple keeps for controls (HIG, Materials); elsewhere it is drawn like it.
 * - `inset`: lies on another glass, so it only catches light and never blurs
 *   (glass on glass turns to mud, and each blur costs a frame's time).
 */
import { useColors } from '@/hooks/useColors'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import React from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { Glint } from './GlassLight'
import { GlassSheen } from './GlassSheen'
import { LIQUID_GLASS } from './nativeGlass'

/** Fine frost in the glass, tiled. */
const FROST = require('@/assets/images/frost.png')

export type GlassKind = 'card' | 'control' | 'inset'

const MILK = {
  bright: {
    card: ['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.3)'],
    control: ['rgba(255,255,255,0.46)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.32)'],
    inset: ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.36)'],
  },
  dark: {
    card: ['rgba(190,202,255,0.12)', 'rgba(150,166,240,0.05)', 'rgba(180,192,255,0.11)'],
    control: ['rgba(200,210,255,0.12)', 'rgba(160,176,245,0.08)', 'rgba(190,202,255,0.12)'],
    inset: ['rgba(210,218,255,0.2)', 'rgba(190,200,255,0.08)', 'rgba(210,218,255,0.15)'],
  },
} as const

/** The light caught along the edge: bright on top, a glow welling up from below. */
export function glassRim(dark: boolean): { boxShadow: string } {
  return {
    boxShadow: dark
      ? 'inset 0 1.5px 1px rgba(214,224,255,0.5), inset 1.5px 0 1px rgba(214,224,255,0.16), inset 0 -12px 20px -12px rgba(170,186,255,0.34), inset 0 -1px 1px rgba(214,224,255,0.2)'
      : 'inset 0 1.5px 1px rgba(255,255,255,0.95), inset 1.5px 0 1px rgba(255,255,255,0.5), inset 0 -14px 22px -14px rgba(255,255,255,0.85), inset 0 -1px 1px rgba(255,255,255,0.5)',
  }
}

/** It floats: a wide soft shadow in the colour of the air. */
const LIFT = {
  bright: '0 12px 28px -10px rgba(46,58,140,0.32), 0 2px 6px -2px rgba(46,58,140,0.14)',
  dark: '0 14px 30px -10px rgba(2,5,24,0.7)',
} as const

export function Glass({
  radius,
  kind = 'card',
  dense = false,
}: {
  radius: number
  kind?: GlassKind
  /** For a pane that lies on the deep sky by day. */
  dense?: boolean
}) {
  const { dark } = useColors()
  const tone = dark ? 'dark' : 'bright'
  const round = { borderRadius: radius }
  const milk = (
    <LinearGradient
      colors={MILK[tone][kind]}
      locations={[0, 0.5, 1]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.7, y: 1 }}
      style={[StyleSheet.absoluteFill, round]}
    />
  )
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {kind === 'inset' ? (
        milk
      ) : (
        <>
          <View style={[StyleSheet.absoluteFill, round, { boxShadow: LIFT[tone] }]} />
          {kind === 'control' && LIQUID_GLASS ? (
            <LIQUID_GLASS
              colorScheme={dark ? 'dark' : 'light'}
              glassEffectStyle="regular"
              tintColor={dark ? 'rgba(150,166,240,0.22)' : 'rgba(255,255,255,0.62)'}
              style={[StyleSheet.absoluteFill, round]}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, round, styles.clip]}>
              <BlurView
                intensity={dark ? 20 : 24}
                tint={dark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              {dark ? <View style={[StyleSheet.absoluteFill, styles.ink]} /> : null}
              {dense && !dark ? <View style={[StyleSheet.absoluteFill, styles.dense]} /> : null}
              {milk}
              <Image
                source={FROST}
                resizeMode="repeat"
                style={[StyleSheet.absoluteFill, styles.frost]}
              />
              {kind === 'card' ? <Glint dark={dark} /> : null}
            </View>
          )}
        </>
      )}
      <View style={[StyleSheet.absoluteFill, round, glassRim(dark)]} />
      <GlassSheen
        radius={radius}
        dark={dark}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  frost: { width: '100%', height: '100%', opacity: 0.5 },
  // Where bright glass lies on the deep sky, its dark words need a lighter pane.
  dense: { backgroundColor: 'rgba(255,255,255,0.5)' },
  // Under the milk at night, so words stay readable when a lit cloud drifts by.
  ink: { backgroundColor: 'rgba(14,20,62,0.46)' },
})
