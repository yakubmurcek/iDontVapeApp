/**
 * The cloud's live face, drawn over the faceless cloud art in the art's own
 * pixels (components/cloud/faceShapes.ts). Put it in the same animated view as
 * the cloud body, at the body's size, and it rides every float, squash and hop.
 *
 * A mood change springs every feature to its new shape, so a sleepy cloud
 * opens its eyes, a petted one squeezes them shut and laughs. Open eyes blink
 * every few seconds and, with `glances`, now and then look aside. With
 * `still` (Reduce Motion) a mood change is instant and nothing blinks.
 * `blinks={false}` pauses the blink and glance timers (a screen out of view).
 * `look` turns the face towards a touch (components/cloud/gaze.ts): the whole
 * face slides that way like a turned head, and the glints run ahead in the eyes.
 */
import React, { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg'

import {
  ART_SIZE,
  BLUSH,
  type CloudMood,
  FACE_INK,
  FACE_PLACE,
  lensPath,
  MOODS,
  openness,
  TONGUE,
} from './faceShapes'
import type { Look } from './gaze'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse)

const ink = {
  fill: FACE_INK,
  stroke: FACE_INK,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** Where a blinking eye goes: nearly a line, bent a little down. */
const BLINK = { top: 0.05, bottom: 0.2 }
const SPRING = { stiffness: 220, damping: 18, mass: 0.7 }
/** How far a glance moves the face, in art pixels (x aside, y up). */
const GLANCE = { x: 9, y: 3 }
/** And how far looking at a touch does: further, it is a real turn. */
const TURN = { x: 17, y: 9 }
/** How far the glints run ahead of the face, as a share of an eye. */
const GLINT_LEAD = 0.2

export function CloudFace({
  mood,
  still = false,
  blinks = true,
  glances = false,
  look,
}: {
  mood: CloudMood
  still?: boolean
  blinks?: boolean
  /** Look aside now and then while the eyes are open (idle life). */
  glances?: boolean
  /** Where a touch pulls it, -1..1 each way (y down). */
  look?: Look
}) {
  const target = MOODS[mood]
  const eyeTop = useSharedValue(target.eye.top)
  const eyeBottom = useSharedValue(target.eye.bottom)
  const mouthTop = useSharedValue(target.mouth.top)
  const mouthBottom = useSharedValue(target.mouth.bottom)
  const mouthWidth = useSharedValue(target.mouthWidth)
  const eyeScale = useSharedValue(target.eyeScale)
  const blush = useSharedValue(target.blush)
  const blink = useSharedValue(0)

  useEffect(() => {
    const to = (v: SharedValue<number>, n: number) => {
      v.value = still ? n : withSpring(n, SPRING)
    }
    to(eyeTop, target.eye.top)
    to(eyeBottom, target.eye.bottom)
    to(mouthTop, target.mouth.top)
    to(mouthBottom, target.mouth.bottom)
    to(mouthWidth, target.mouthWidth)
    to(eyeScale, target.eyeScale)
    blush.value = still ? target.blush : withTiming(target.blush, { duration: 450 })
  }, [blush, eyeBottom, eyeScale, eyeTop, mouthBottom, mouthTop, mouthWidth, still, target])

  // Blink at a living, uneven rhythm, only while the eyes are open.
  const eyesOpen = openness(target.eye.top, target.eye.bottom) > 0.3
  useEffect(() => {
    if (still || !blinks || !eyesOpen) return
    let timer: ReturnType<typeof setTimeout>
    const next = (first: boolean) => {
      timer = setTimeout(
        () => {
          const twice = Math.random() < 0.22
          const once = withSequence(
            withTiming(1, { duration: 70 }),
            withTiming(0, { duration: 120 }),
          )
          blink.value = twice ? withSequence(once, withDelay(90, once)) : once
          next(false)
        },
        (first ? 1200 : 2600) + Math.random() * 3200,
      )
    }
    next(true)
    return () => {
      clearTimeout(timer)
      blink.value = 0
    }
  }, [blink, blinks, eyesOpen, still])

  // An open eye mixed toward the blink line.
  const eyeT = useDerivedValue(() => eyeTop.value + (BLINK.top - eyeTop.value) * blink.value)
  const eyeB = useDerivedValue(
    () => eyeBottom.value + (BLINK.bottom - eyeBottom.value) * blink.value,
  )

  const m = FACE_PLACE.mouth
  const mouth = useAnimatedProps(() => ({
    d: lensPath(m.x, m.y, m.r, mouthWidth.value, mouthTop.value, mouthBottom.value),
  }))
  // A tongue at the bottom of an open, wide mouth (a laugh, not an "o").
  const tongue = useAnimatedProps(() => {
    const depth = (Math.max(mouthBottom.value, mouthTop.value) - mouthTop.value) * m.r * 0.75
    const wide = Math.min(1, Math.max(0, (mouthWidth.value - 0.75) / 0.25))
    const open = Math.min(1, Math.max(0, (depth - m.r * 0.5) / (m.r * 0.4)))
    const bottomY = m.y + mouthBottom.value * m.r * 0.75
    return {
      cx: m.x + m.r * 0.08,
      cy: bottomY - depth * 0.22,
      rx: m.r * mouthWidth.value * 0.42,
      ry: depth * 0.24,
      opacity: wide * open,
    }
  })

  const cheeks = useAnimatedProps(() => ({ opacity: blush.value }))

  // A glance: the whole face slides a few pixels aside (and a hair up), holds,
  // and comes back, like a turn of the head. Moved as a view, because an
  // animated transform on an SVG group is ignored, like its opacity.
  const lookX = useSharedValue(0)
  const lookY = useSharedValue(0)
  useEffect(() => {
    if (still || !blinks || !glances || !eyesOpen) return
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(
        () => {
          const side = Math.random() < 0.5 ? -1 : 1
          const hold = 700 + Math.random() * 700
          const go = { stiffness: 160, damping: 16 }
          lookX.value = withSequence(withSpring(side, go), withDelay(hold, withSpring(0, go)))
          lookY.value = withSequence(withSpring(1, go), withDelay(hold, withSpring(0, go)))
          next()
        },
        4500 + Math.random() * 4500,
      )
    }
    next()
    return () => {
      clearTimeout(timer)
      lookX.value = withSpring(0)
      lookY.value = withSpring(0)
    }
  }, [blinks, eyesOpen, glances, lookX, lookY, still])
  const [width, setWidth] = useState(0)
  const px = width / ART_SIZE.width
  const turnX = useDerivedValue(() => (look ? look.x.value : 0))
  const turnY = useDerivedValue(() => (look ? look.y.value : 0))
  const gaze = useAnimatedStyle(() => ({
    transform: [
      { translateX: (lookX.value * GLANCE.x + turnX.value * TURN.x) * px },
      { translateY: (turnY.value * TURN.y - lookY.value * GLANCE.y) * px },
      // A turned face is a little narrower.
      { scaleX: 1 - 0.05 * Math.abs(turnX.value) },
    ],
  }))
  const leadX = useDerivedValue(() => (turnX.value + lookX.value * 0.6) * GLINT_LEAD)
  const leadY = useDerivedValue(() => turnY.value * GLINT_LEAD)

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Animated.View style={[StyleSheet.absoluteFill, gaze]}>
        <Svg
          style={StyleSheet.absoluteFill}
          viewBox={`0 0 ${ART_SIZE.width} ${ART_SIZE.height}`}
          preserveAspectRatio="xMidYMid slice"
          pointerEvents="none"
        >
          <Defs>
            <RadialGradient
              id="blush"
              cx="50%"
              cy="50%"
              r="50%"
            >
              <Stop
                offset="0"
                stopColor={BLUSH}
                stopOpacity={0.9}
              />
              <Stop
                offset="1"
                stopColor={BLUSH}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          {/* Opacity on each ellipse: an animated opacity on a G is ignored. */}
          {[FACE_PLACE.leftCheek, FACE_PLACE.rightCheek].map((c) => (
            <AnimatedEllipse
              key={c.x}
              cx={c.x}
              cy={c.y}
              rx={c.rx}
              ry={c.ry}
              fill="url(#blush)"
              animatedProps={cheeks}
            />
          ))}
          <G>
            {[FACE_PLACE.leftEye, FACE_PLACE.rightEye].map((e) => (
              <Eye
                key={e.x}
                place={e}
                top={eyeT}
                bottom={eyeB}
                scale={eyeScale}
                leadX={leadX}
                leadY={leadY}
              />
            ))}
            <AnimatedPath
              animatedProps={mouth}
              {...ink}
              strokeWidth={FACE_PLACE.stroke * m.r}
            />
            <AnimatedEllipse
              animatedProps={tongue}
              fill={TONGUE}
            />
          </G>
        </Svg>
      </Animated.View>
    </View>
  )
}

/** One eye: the lens, and a glint that shows as it opens. */
function Eye({
  place,
  top,
  bottom,
  scale,
  leadX,
  leadY,
}: {
  place: { x: number; y: number; r: number }
  top: SharedValue<number>
  bottom: SharedValue<number>
  scale: SharedValue<number>
  /** How far the glints sit off their place, in eye radii. */
  leadX: Readonly<SharedValue<number>>
  leadY: Readonly<SharedValue<number>>
}) {
  const lens = useAnimatedProps(() => ({
    d: lensPath(place.x, place.y, place.r * scale.value, 1, top.value, bottom.value),
    strokeWidth: FACE_PLACE.stroke * place.r * scale.value,
  }))
  const glint = useAnimatedProps(() => {
    const r = place.r * scale.value
    const open = openness(top.value, bottom.value)
    return {
      cx: place.x - r * (0.3 - leadX.value),
      cy: place.y + top.value * r * 0.42 + leadY.value * r,
      rx: r * 0.24,
      ry: r * 0.24 * Math.max(0.2, open),
      opacity: open * 0.95,
    }
  })
  // A second, tiny glint low on the other side: the eye reads wet, not flat.
  const glint2 = useAnimatedProps(() => {
    const r = place.r * scale.value
    const open = openness(top.value, bottom.value)
    return {
      cx: place.x + r * (0.32 + leadX.value),
      cy: place.y + bottom.value * r * 0.38 + leadY.value * r,
      rx: r * 0.11,
      ry: r * 0.11 * Math.max(0.2, open),
      opacity: Math.max(0, open - 0.35) * 1.3,
    }
  })
  return (
    <>
      <AnimatedPath
        animatedProps={lens}
        {...ink}
      />
      <AnimatedEllipse
        animatedProps={glint}
        fill="#FFFFFF"
      />
      <AnimatedEllipse
        animatedProps={glint2}
        fill="#FFFFFF"
      />
    </>
  )
}
