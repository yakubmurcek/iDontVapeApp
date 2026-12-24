/**
 * The cloud's body: a halo behind it, the faceless art drawn as thin rows that
 * bend like jelly (utils/softBody.ts), a soft light that drifts over it, and
 * the face, which rides the bend. Fills the art's box (852 x 478 shape) at
 * `width` points; CloudBuddy crops it to the cloud, CloudHero stacks it on its
 * scene.
 *
 * With `still` (Reduce Motion) it is the plain picture.
 */
import React, { memo, useCallback, useMemo, useState } from 'react'
import { Image, type ImageSourcePropType, PixelRatio, StyleSheet, View } from 'react-native'
import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated'

import {
  BODY_CENTRE_X,
  BODY_WIDTH,
  type BodyRow,
  bodyRows,
  heightOf,
  onGrid,
  type SoftLimits,
  type SoftPose,
  warp,
} from '@/utils/softBody'

import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'

import { ART_SIZE, FACE_PLACE } from './faceShapes'
import type { SoftBody } from './useSoftBody'

/** The faceless cloud in each light (scripts/make-daylight-art.py). */
export const CLOUD_BODIES: Record<Light, ImageSourcePropType> = {
  dawn: require('@/assets/images/cloud/cloud-body-dawn.png'),
  day: require('@/assets/images/cloud/cloud-body-day.png'),
  dusk: require('@/assets/images/cloud/cloud-body-blank.png'),
  night: require('@/assets/images/cloud/cloud-body-night.png'),
}
const LIGHT = require('@/assets/images/cloud/cloud-light.png')
const GLOW = require('@/assets/images/cloud/cloud-glow.png')
/** Room around the art in the halo picture (scripts/make-cloud-extras.py). */
const GLOW_PAD = 120

/** The smallest move worth drawing, in points: a quarter of a device pixel. */
const STEP = 0.25 / PixelRatio.get()

/** The rows the face and the light ride on. */
const FACE_V = heightOf(FACE_PLACE.leftEye.y + 14)
const LIGHT_V = heightOf(165)

/** Before the first frame. The face and the rows: x, y, width, height. */
const AT_REST = [0, 0, 1, 1]
/** The light: x, y, opacity. */
const LIGHT_AT_REST = [0, 0, 0.4]

/**
 * `place()` as a shared value that changes only when a number in it does. At
 * rest the body rolls by a point in seconds, so on a grid (`onGrid`) most frames
 * give the same numbers. A style that reads this then skips them; one that made
 * its own transform would redraw every frame, as Reanimated sees a new array.
 */
function usePlace(place: () => number[], start = AT_REST): SharedValue<number[]> {
  const steady = useSharedValue(start)
  useAnimatedReaction(place, (now, was) => {
    if (!was || now.some((n, i) => n !== was[i])) steady.value = now
  })
  return steady
}

export function CloudBody({
  source: fixed,
  width,
  soft,
  still,
  glow,
  children,
}: {
  /** The faceless cloud, in the art's shape; by default the one for the light outside. */
  source?: ImageSourcePropType
  /** Width of the whole art box in points. */
  width: number
  soft: SoftBody
  still: boolean
  /** The halo, 0..1. */
  glow: SharedValue<number>
  /** The face. */
  children?: React.ReactNode
}) {
  const light = useDaylight()
  const source = fixed ?? CLOUD_BODIES[light]
  const scale = width / ART_SIZE.width
  const height = ART_SIZE.height * scale
  const rows = useMemo(() => bodyRows(scale, PixelRatio.get()), [scale])
  const [shown, setShown] = useState(false)
  const show = useCallback(() => setShown(true), [])
  const widthStep = STEP / ((BODY_WIDTH / 2) * scale)
  const { bend, drag, limits, phase, poke, pokeSide, pokeV } = soft

  const pose = useDerivedValue<SoftPose>(() => ({
    phase: phase.value,
    bend: bend.value,
    drag: drag.value,
    poke: poke.value,
    pokeV: pokeV.value,
    pokeSide: pokeSide.value,
  }))

  const halo = useAnimatedStyle(() => ({ opacity: glow.value }))
  const faceAt = usePlace(() => {
    'worklet'
    const w = warp(FACE_V, pose.value, limits)
    return [onGrid(w.dx * scale, STEP), onGrid(-w.dy * scale, STEP), onGrid(w.sx, widthStep)]
  })
  const face = useAnimatedStyle(() => {
    const [x, y, sx] = faceAt.value
    return { transform: [{ translateX: x }, { translateY: y }, { scaleX: sx }] }
  })
  const lightAt = usePlace(() => {
    'worklet'
    const p = pose.value
    const w = warp(LIGHT_V, p, limits)
    return [
      onGrid((w.dx + 26 * Math.sin(p.phase - 0.9)) * scale, STEP),
      onGrid(-w.dy * scale, STEP),
      onGrid(0.4 + 0.35 * Math.sin(p.phase), 0.01),
    ]
  }, LIGHT_AT_REST)
  const shimmer = useAnimatedStyle(() => {
    const [x, y, opacity] = lightAt.value
    return { opacity, transform: [{ translateX: x }, { translateY: y }] }
  })

  const box = { width, height }
  return (
    <View
      style={box}
      pointerEvents="none"
    >
      <Animated.Image
        source={GLOW}
        style={[
          styles.layer,
          {
            left: -GLOW_PAD * scale,
            top: -GLOW_PAD * scale,
            width: width + 2 * GLOW_PAD * scale,
            height: height + 2 * GLOW_PAD * scale,
          },
          halo,
        ]}
      />
      {still ? (
        <Image
          source={source}
          style={box}
          onLoadEnd={show}
        />
      ) : (
        rows.map((row, i) => (
          <Row
            key={i}
            source={source}
            row={row}
            pose={pose}
            limits={limits}
            width={width}
            height={height}
            // The first row's picture stands for all of them: they share it.
            onLoadEnd={i === 0 ? show : undefined}
          />
        ))
      )}
      {/* Not before the body is drawn: a face alone would float in the sky for
          the frames the picture takes to load (a new screen sliding in).
          onLoadEnd also fires if it fails, so the cloud never loses its face. */}
      {shown ? (
        <>
          {still ? null : (
            <Animated.Image
              source={LIGHT}
              style={[styles.layer, box, shimmer]}
            />
          )}
          <Animated.View
            style={[
              styles.layer,
              box,
              { transformOrigin: [BODY_CENTRE_X * scale, FACE_PLACE.leftEye.y * scale, 0] },
              face,
            ]}
          >
            {children}
          </Animated.View>
        </>
      ) : null}
    </View>
  )
}

/**
 * A slice of the picture that shifts, widens and stretches with its height.
 * Memoized: there are up to two dozen, and none changes with the face.
 */
const Row = memo(function Row({
  source,
  row,
  pose,
  limits,
  width,
  height,
  onLoadEnd,
}: {
  source: ImageSourcePropType
  row: BodyRow
  pose: Readonly<SharedValue<SoftPose>>
  limits: SoftLimits
  width: number
  height: number
  onLoadEnd?: () => void
}) {
  const scale = width / ART_SIZE.width
  const topV = heightOf(row.top / scale)
  const widthStep = STEP / ((BODY_WIDTH / 2) * scale)
  const bottomV = heightOf((row.top + row.height) / scale)
  const at = usePlace(() => {
    'worklet'
    // Read once: on the first run (JS side) each read waits for the UI thread.
    const p = pose.value
    const a = warp(topV, p, limits)
    const b = warp(bottomV, p, limits)
    return [
      onGrid(((a.dx + b.dx) / 2) * scale, STEP),
      onGrid((-(a.dy + b.dy) / 2) * scale, STEP),
      onGrid((a.sx + b.sx) / 2, widthStep),
      onGrid(Math.max(0.2, 1 + ((a.dy - b.dy) * scale) / row.height), STEP / row.height),
    ]
  })
  const style = useAnimatedStyle(() => {
    const [x, y, sx, sy] = at.value
    return {
      transform: [{ translateX: x }, { translateY: y }, { scaleX: sx }, { scaleY: sy }],
    }
  })
  return (
    <Animated.View
      style={[
        styles.row,
        {
          top: row.top,
          width,
          height: row.height,
          transformOrigin: [BODY_CENTRE_X * scale, row.height / 2, 0],
        },
        style,
      ]}
    >
      <Image
        source={source}
        style={[styles.layer, { top: -row.top, width, height }]}
        fadeDuration={0}
        onLoadEnd={onLoadEnd}
      />
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  row: { position: 'absolute', left: 0, overflow: 'hidden' },
})
