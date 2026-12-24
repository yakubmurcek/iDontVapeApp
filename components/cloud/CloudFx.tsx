/**
 * The little things that fly off the cloud: puffs from under a landing, a
 * cloudlet it blows, hearts while it is petted, z's while it sleeps, sparkles
 * when it cheers. `useCloudFx` gives a function to play one and the two layers
 * to draw, one behind the cloud and one in front. Decoration only: hidden from
 * VoiceOver, never touchable, and off under Reduce Motion.
 */
import { Night, Rounded } from '@/constants/Colors'
import { type FxKind, type FxSpec, fxFor, underCeiling } from '@/utils/cloudLife'
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

const PUFF = require('@/assets/images/cloud/cloud-puff.png')
const PUFF_SHAPE = 106 / 168
const VAPOR = require('@/assets/images/cloud/cloud-vapor.png')
/** Never more than this many at once in a layer, however fast someone taps. */
const MOST = 18
const SPARKS = [Night.lilac, '#FFF4D6', Night.pink, Night.mint] as const

/** A four-point sparkle and a heart, both in a 24 x 24 box. */
export const SPARKLE_PATH =
  'M12 0C12.9 7.2 16.8 11.1 24 12C16.8 12.9 12.9 16.8 12 24C11.1 16.8 7.2 12.9 0 12C7.2 11.1 11.1 7.2 12 0Z'
const HEART_PATH =
  'M12 21.5C4.8 15.6 1.6 12 1.6 7.9C1.6 4.8 4 2.5 6.9 2.5C9 2.5 10.9 3.7 12 5.7C13.1 3.7 15 2.5 17.1 2.5C20 2.5 22.4 4.8 22.4 7.9C22.4 12 19.2 15.6 12 21.5Z'
const HEART_SHINE = 'M5 8.2C5 6.7 6 5.6 7.4 5.5'

type Flying = FxSpec & { id: number }
type Listener = (fresh: Flying[]) => void
export type PlayFx = (kind: FxKind, count?: number, side?: number) => void

/** `snug`: no room above the cloud, so nothing rises far over it. */
export function useCloudFx(
  size: number,
  still: boolean,
  snug = false,
): { play: PlayFx; behind: React.ReactNode; front: React.ReactNode } {
  // The layers keep their own state, so a puff never re-renders the cloud.
  const layers = useRef(new Set<Listener>()).current
  const nextId = useRef(0)
  const play = useCallback<PlayFx>(
    (kind, count = 1, side = 1) => {
      if (still) return
      const fresh = fxFor(kind, count, Math.random, side).map((f) => ({
        ...(snug ? underCeiling(f) : f),
        id: nextId.current++,
      }))
      layers.forEach((add) => add(fresh))
    },
    [layers, snug, still],
  )
  return useMemo(() => {
    const layer = (isBehind: boolean) => (
      <FxLayer
        layers={layers}
        behind={isBehind}
        size={size}
      />
    )
    return { play, behind: layer(true), front: layer(false) }
  }, [layers, play, size])
}

/** What flies behind the cloud, or in front of it. */
function FxLayer({
  layers,
  behind,
  size,
}: {
  layers: Set<Listener>
  behind: boolean
  size: number
}) {
  const [flying, setFlying] = useState<Flying[]>([])
  useEffect(() => {
    const add: Listener = (fresh) => {
      const mine = fresh.filter((f) => f.behind === behind)
      if (mine.length > 0) setFlying((all) => [...all, ...mine].slice(-MOST))
    }
    layers.add(add)
    return () => void layers.delete(add)
  }, [behind, layers])
  const done = useCallback((id: number) => setFlying((all) => all.filter((f) => f.id !== id)), [])
  if (flying.length === 0) return null
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {flying.map((f) => (
        <Flier
          key={f.id}
          fx={f}
          size={size}
          onDone={done}
        />
      ))}
    </View>
  )
}

const Flier = memo(function Flier({
  fx,
  size,
  onDone,
}: {
  fx: Flying
  size: number
  onDone: (id: number) => void
}) {
  const t = useSharedValue(0)
  const { id, delay, ms } = fx
  useEffect(() => {
    t.value = withDelay(
      delay,
      withTiming(1, { duration: ms, easing: Easing.linear }, (finished) => {
        if (finished) runOnJS(onDone)(id)
      }),
    )
    // Once per flier; its spec never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { dx, dy, kind, turn } = fx
  const style = useAnimatedStyle(() => {
    const p = t.value
    // Leaves fast and drifts to a stop; hearts and z's float at an even pace.
    const floats = kind === 'heart' || kind === 'z'
    const go = floats ? p : 1 - Math.pow(1 - p, 3)
    const swing = floats ? Math.sin(p * Math.PI * 2.5) * 0.028 : 0
    // Pops in with a small overshoot.
    const born = Math.min(1, p / 0.22)
    const grow = born < 1 ? born * (1.9 - 0.9 * born) : 1
    // Most things shrink away at the end: fading over the night turns them grey.
    const away = kind === 'puff' ? 1 - p * p : 1 - Math.pow(Math.max(0, (p - 0.6) / 0.4), 2)
    const swell = kind === 'blow' ? 1 + 0.35 * p : away
    const fade = kind === 'blow' ? 1 - Math.max(0, (p - 0.6) / 0.4) : 1
    return {
      opacity: Math.min(1, p * 10) * fade,
      transform: [
        { translateX: (dx * go + swing) * size },
        { translateY: dy * go * size },
        { rotate: `${turn * go}deg` },
        { scale: Math.max(0.01, grow * swell) },
      ],
    }
  })

  const s = fx.size * size
  return (
    <Animated.View
      style={[
        styles.flier,
        { left: (0.5 + fx.x) * size - s / 2, top: fx.y * size - s / 2, width: s, height: s },
        style,
      ]}
    >
      <Glyph
        kind={fx.kind}
        id={fx.id}
        size={s}
      />
    </Animated.View>
  )
})

function Glyph({ kind, id, size }: { kind: FxKind; id: number; size: number }) {
  if (kind === 'puff') {
    return (
      <Image
        source={VAPOR}
        style={{ width: size, height: size }}
      />
    )
  }
  if (kind === 'blow') {
    return (
      <Image
        source={PUFF}
        style={{ width: size, height: size * PUFF_SHAPE }}
      />
    )
  }
  if (kind === 'z') {
    return (
      <Text
        allowFontScaling={false}
        style={[styles.z, { fontSize: size, lineHeight: size * 1.15 }]}
      >
        z
      </Text>
    )
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
    >
      {kind === 'heart' ? (
        <>
          <Path
            d={HEART_PATH}
            fill={Night.pink}
          />
          <Path
            d={HEART_SHINE}
            stroke="#FFFFFF"
            strokeOpacity={0.85}
            strokeWidth={1.8}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <Path
          d={SPARKLE_PATH}
          fill={SPARKS[id % SPARKS.length]}
        />
      )}
    </Svg>
  )
}

const styles = StyleSheet.create({
  flier: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  z: { ...Rounded, color: Night.lilac, fontWeight: '900', textAlign: 'center' },
})
