/**
 * "I'm craving": the cloud drops in, splashes down and rides the craving out.
 *
 * One clock drives everything. One breath is one wave (utils/swell.ts): the
 * water lifts the cloud as you breathe in and lets it down as you breathe out,
 * and the cloud leans with the slope under it. The craving is the sea: high
 * and pink at the start, low and mint as the 15 minutes run out. It is a
 * picture of the countdown, not a claim about how strong a craving is.
 *
 * Tapping the cloud dunks it. Per frame only transforms and opacity move; the
 * waves are redrawn once a second as they calm. `active` false (another sheet
 * on top) rests the clock. Reduce Motion: no drop, no waves; the cloud floats
 * on a still sea and only its face, the words and the colours change.
 */
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { Ring } from '@/components/today/Ring'
import { Night, Rounded } from '@/constants/Colors'
import { AIR } from '@/constants/Air'
import { useDaylight } from '@/hooks/useDaylight'
import { useColors } from '@/hooks/useColors'
import { mixHex, seaCalm } from '@/utils/sos'
import {
  breathFill,
  breathPhase,
  breathingIn,
  surfacePath,
  surfaceTilt,
  surfaceY,
} from '@/utils/swell'
import * as Haptics from 'expo-haptics'
import React, { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type FrameInfo,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg'

/** Colours at the start, halfway and at the end: pink, lilac, mint. */
const FAR = ['#5B4A9E', '#48549F', '#2F6690'] as const
const CREST = ['#F4A3C9', '#ACA5F6', '#86E6C9'] as const
const DEPTH = ['#B565A4', '#6F68C4', '#3E9C93'] as const

/** Room between the cloud and the time ring. */
const RING_GAP = 56
/** The still-water line, up from the ring's foot. */
const WATER_UP = 46
/** How much of the wave is left when the countdown is over. */
const CALMEST = 0.28
/** The clock starts here, so the cloud lands as the first breath in begins. */
const LEAD_IN_S = 1.5
const DROP_DELAY_MS = 380
const DROP_MS = 520
/** The longest step of the clock, so a dropped frame or a paused app never jumps the wave. */
const MAX_STEP_MS = 64

const landHaptic = () =>
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})

interface CloudAtSeaProps {
  /** The cloud's size; the ring is a little larger. */
  size: number
  /** 0..1 of the countdown. */
  progress: number
  /** Shown inside the ring, above the cloud (the time left). */
  timer: React.ReactNode
  active?: boolean
}

export function CloudAtSea({ size, progress, timer, active = true }: CloudAtSeaProps) {
  const still = useReducedMotion()
  const { deep } = AIR[useDaylight()]
  const colors = useColors()
  const { width } = useWindowDimensions()
  const [inhaling, setInhaling] = useState(false)

  const stage = size + RING_GAP
  const water = stage - WATER_UP
  const calm = seaCalm(progress)
  // Rounded, so the paths are only rebuilt when the change could be seen.
  const amp = Math.round((size / 214) * 17 * (1 - (1 - CALMEST) * calm) * 5) / 5
  const length = Math.round(width * 1.4)
  const cloudW = size * 0.94
  const cloudH = (cloudW * 300) / 474
  /** How deep it sits in the water. */
  const sink = cloudH * 0.13

  const clock = useSharedValue(-LEAD_IN_S)
  // One and the same function: a new one per render would restart the clock and
  // drop a frame every second.
  const tick = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet'
      clock.value += Math.min(MAX_STEP_MS, timeSincePreviousFrame ?? 0) / 1000
    },
    [clock],
  )
  const frame = useFrameCallback(tick)
  useEffect(() => {
    frame.setActive(active)
  }, [active, frame])

  // The words and the face turn exactly with the wave.
  useAnimatedReaction(
    () => breathingIn(clock.value),
    (now, before) => {
      if (now !== before) runOnJS(setInhaling)(now)
    },
  )

  /** Still water: the cloud sits on a flat stretch, the crest. */
  const phase = useDerivedValue(() => (still ? Math.PI : breathPhase(clock.value)))

  // ----- Landing -----
  /** From inside the ring, where the sheet does not cut it off. */
  const drop = water - cloudH + sink
  /** Points above the water; negative = pushed under. */
  const fall = useSharedValue(still ? 0 : drop)
  const squash = useSharedValue(0)
  const splash = useSharedValue(0)
  /** Everything the cloud pushes on: foam, rings, the dip of the sea. */
  const hit = useCallback(
    (delay: number) => {
      splash.value = withDelay(
        delay,
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: 1500, easing: Easing.linear }),
        ),
      )
      squash.value = withDelay(
        delay,
        withSequence(
          withTiming(1, { duration: 110, easing: Easing.out(Easing.quad) }),
          withSpring(0, { stiffness: 130, damping: 7, mass: 0.8 }),
        ),
      )
    },
    [splash, squash],
  )
  useEffect(() => {
    if (still) return
    // Falls, goes under with its own speed, and the water pushes it back up.
    fall.value = withDelay(
      DROP_DELAY_MS,
      withSequence(
        withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.quad) }, (done) => {
          if (done) runOnJS(landHaptic)()
        }),
        withTiming(-cloudH * 0.12, { duration: 140, easing: Easing.out(Easing.quad) }),
        withSpring(0, { stiffness: 42, damping: 4.6, mass: 1 }),
      ),
    )
    hit(DROP_DELAY_MS + DROP_MS)
    // Once, as the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dunk = useCallback(() => {
    if (still) return
    fall.value = withSequence(
      withTiming(-cloudH * 0.16, { duration: 130, easing: Easing.out(Easing.quad) }),
      withSpring(0, { stiffness: 60, damping: 5, mass: 1 }),
    )
    hit(0)
  }, [cloudH, fall, hit, still])

  /** Points the cloud drifts along: with the crest, back in the trough. */
  const drift = useDerivedValue(() => (still ? 0 : size * 0.045 * Math.sin(phase.value)))
  /** The wave right under the drifting cloud. */
  const under = useDerivedValue(() => phase.value + (drift.value * 2 * Math.PI) / length)

  const ride = useAnimatedStyle(() => {
    const air = Math.min(1, Math.max(0, fall.value) / 60)
    return {
      // Fades in at the top of its fall.
      opacity: still ? 1 : Math.min(1, Math.max(0, (drop - fall.value) / (drop * 0.12))),
      transform: [
        { translateX: drift.value },
        { translateY: surfaceY(under.value, amp) + sink - fall.value },
        { rotate: `${still ? 0 : surfaceTilt(under.value, amp, length) * 0.9 * (1 - air)}deg` },
      ],
    }
  })
  const breathe = useAnimatedStyle(() => {
    const full = still ? 1 : 0.86 + 0.14 * breathFill(phase.value)
    // Long while it falls, flat as it hits.
    const stretch = Math.min(1, Math.max(0, fall.value) / 90)
    return {
      transform: [
        { scaleX: full * (1 - 0.05 * stretch + 0.08 * squash.value) },
        { scaleY: full * (1 + 0.07 * stretch - 0.11 * squash.value) },
      ],
    }
  })
  const glow = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.5 * (still ? 0.5 : breathFill(phase.value)),
    transform: [{ scale: 0.86 + 0.2 * (still ? 0.5 : breathFill(phase.value)) }],
  }))
  /** Foam and rings stay on the surface at the cloud, whatever the cloud does. */
  const atWaterline = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.value },
      { translateY: surfaceY(under.value, amp) },
      { rotate: `${still ? 0 : surfaceTilt(under.value, amp, length)}deg` },
    ],
  }))
  const foam = useAnimatedStyle(() => {
    const touching = 1 - Math.min(1, Math.max(0, fall.value) / 12)
    const full = still ? 1 : 0.88 + 0.12 * breathFill(phase.value)
    return {
      opacity: touching,
      transform: [{ scaleX: full * (1 + 0.12 * squash.value) }],
    }
  })

  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, { height: stage }]}>
        <View style={{ width: stage, height: stage }}>
          <Ring
            progress={progress}
            color={Night.pink}
            size={stage}
            stroke={6}
          />
        </View>
      </View>

      <Water style={{ top: water - 20 }}>
        <Wave
          clock={clock}
          width={width}
          length={Math.round(width * 0.82)}
          amp={amp * 0.62}
          seconds={-13}
          top={mixHex(FAR, calm)}
        />
      </Water>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          { top: water - cloudH / 2 - size * 0.7, width: size * 1.4, height: size * 1.4 },
          glow,
        ]}
      >
        <Glow />
      </Animated.View>

      <Animated.View style={[styles.cloud, { top: water - cloudH }, ride]}>
        <Animated.View style={[styles.foot, breathe]}>
          <CloudBuddy
            size={cloudW}
            mood={inhaling ? 'breatheIn' : 'breatheOut'}
            float={false}
            lively={false}
            onPress={dunk}
          />
        </Animated.View>
      </Animated.View>

      {/* Over the cloud, which falls past it. */}
      <View
        pointerEvents="none"
        style={[styles.timer, { top: stage * 0.13 }]}
      >
        {timer}
      </View>

      <Water style={{ top: water }}>
        <Wave
          phase={phase}
          width={width}
          length={length}
          amp={amp}
          top={mixHex(CREST, calm)}
          bottom={mixHex(DEPTH, calm)}
          shine
        />
      </Water>

      <Animated.View
        pointerEvents="none"
        style={[styles.waterline, { top: water }, atWaterline]}
      >
        <Animated.View style={foam}>
          <Foam width={cloudW} />
        </Animated.View>
        <SplashRing
          splash={splash}
          width={cloudW}
        />
        <SplashRing
          splash={splash}
          width={cloudW}
          late
        />
        {DROPS.map((d, i) => (
          <Drop
            key={i}
            splash={splash}
            scale={size / 214}
            half={cloudW * 0.42}
            {...d}
          />
        ))}
      </Animated.View>

      <Water style={{ top: water + 42 }}>
        <Wave
          clock={clock}
          width={width}
          length={Math.round(width * 1.1)}
          amp={amp * 0.55}
          seconds={7.5}
          top={deep}
          body={CALM_BODY}
        />
      </Water>

      <Text
        style={[styles.label, { color: colors.text }]}
        // One steady line: announcing every turn would talk over everything else.
        accessibilityLabel="Breathe in for 4 seconds, and out for 6."
      >
        {inhaling ? 'Breathe in' : 'Breathe out'}
      </Text>
    </View>
  )
}

/** A strip of sea from its still-water line down to the foot of the scene. */
function Water({ style, children }: { style: { top: number }; children: React.ReactNode }) {
  return (
    <View
      pointerEvents="none"
      style={[styles.water, style]}
    >
      {children}
    </View>
  )
}

/** A gradient's own name: on the web every picture on the page shares one namespace. */
function useSvgId() {
  return `sea${useId().replace(/[^a-zA-Z0-9]/g, '')}`
}

/** Drawn this far below the still-water line; the rest is one flat colour. */
const BODY = 90
/** The calm water ends sooner, or it would show through the fading air below it. */
const CALM_BODY = 48

interface WaveProps {
  width: number
  length: number
  amp: number
  top: string
  /** Fades to this colour; one flat colour without it. */
  bottom?: string
  /** A bright line along the crest and glints under it. */
  shine?: boolean
  /** Moves so that `phase` is always in the middle of the screen (the ridden wave). */
  phase?: SharedValue<number>
  /** Or on its own: one wave length per this many seconds, negative = the other way. */
  clock?: SharedValue<number>
  seconds?: number
  body?: number
}

function Wave({
  width,
  length,
  amp,
  top,
  bottom,
  shine,
  phase,
  clock,
  seconds = 1,
  body = BODY,
}: WaveProps) {
  const still = useReducedMotion()
  const mid = amp * 1.2 + 2
  const span = width + length
  const line = useMemo(() => surfacePath(span, length, amp, mid), [amp, length, mid, span])
  const move = useAnimatedStyle(() => {
    const turns = phase
      ? phase.value / (2 * Math.PI) - width / 2 / length
      : still || !clock
        ? 0.3
        : clock.value / seconds
    return { transform: [{ translateX: -length * (turns - Math.floor(turns)) }] }
  })
  const deep = mid + body
  const fill = useSvgId()
  return (
    <>
      <Animated.View style={[{ marginTop: -mid, width: span }, move]}>
        <Svg
          width={span}
          height={deep}
        >
          {bottom ? (
            <Defs>
              <LinearGradient
                id={fill}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <Stop
                  offset="0"
                  stopColor={top}
                />
                <Stop
                  offset="0.75"
                  stopColor={bottom}
                />
              </LinearGradient>
            </Defs>
          ) : null}
          <Path
            d={`${line}V${deep}H0Z`}
            fill={bottom ? `url(#${fill})` : top}
          />
          {shine ? (
            <>
              <Path
                d={line}
                stroke="#FFFFFF"
                strokeOpacity={0.55}
                strokeWidth={2.5}
                fill="none"
              />
              <Path
                d={line}
                y={13}
                stroke="#FFFFFF"
                strokeOpacity={0.26}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeDasharray={`${length * 0.09} ${length * 0.17} ${length * 0.035} ${length * 0.205}`}
                fill="none"
              />
            </>
          ) : null}
        </Svg>
      </Animated.View>
      <View style={[styles.fillDown, { backgroundColor: bottom ?? top }]} />
    </>
  )
}

/** The soft light around the cloud; it swells with the breath. */
function Glow() {
  const id = useSvgId()
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
    >
      <Defs>
        <RadialGradient
          id={id}
          cx="50%"
          cy="50%"
          r="50%"
        >
          <Stop
            offset="0"
            stopColor={Night.lilac}
            stopOpacity={0.85}
          />
          <Stop
            offset="0.55"
            stopColor={Night.lilacStrong}
            stopOpacity={0.4}
          />
          <Stop
            offset="1"
            stopColor={Night.lilacStrong}
            stopOpacity={0}
          />
        </RadialGradient>
      </Defs>
      <Circle
        cx="50"
        cy="50"
        r="50"
        fill={`url(#${id})`}
      />
    </Svg>
  )
}

/** Where the cloud meets the water: a bright rim of foam and its light below. */
function Foam({ width }: { width: number }) {
  const w = width * 1.16
  const id = useSvgId()
  return (
    <Svg
      width={w}
      height={44}
      viewBox="0 0 200 44"
      preserveAspectRatio="none"
      style={styles.foam}
    >
      <Defs>
        <RadialGradient
          id={id}
          cx="50%"
          cy="50%"
          r="50%"
        >
          <Stop
            offset="0"
            stopColor="#FFFFFF"
            stopOpacity={0.5}
          />
          <Stop
            offset="1"
            stopColor="#FFFFFF"
            stopOpacity={0}
          />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx="100"
        cy="22"
        rx="96"
        ry="17"
        fill={`url(#${id})`}
      />
    </Svg>
  )
}

/** A ring running out over the water from where it landed. */
function SplashRing({
  splash,
  width,
  late = false,
}: {
  splash: SharedValue<number>
  width: number
  late?: boolean
}) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (splash.value - (late ? 0.18 : 0)) / 0.8))
    const out = 1 - (1 - t) * (1 - t)
    return {
      opacity: t <= 0 || t >= 1 ? 0 : 0.7 * (1 - t),
      transform: [{ scale: 0.75 + (late ? 0.55 : 0.8) * out }],
    }
  })
  const height = width * 0.2
  return (
    <Animated.View style={[styles.ring, { marginTop: -height / 2 }, style]}>
      <Svg
        width={width}
        height={height}
      >
        {/* The near half: the far one is behind the cloud. */}
        <Path
          d={`M2 ${height / 2}A${width / 2 - 2} ${height / 2 - 2} 0 0 0 ${width - 2} ${height / 2}`}
          stroke="#FFFFFF"
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  )
}

/** Drops thrown up at each side: sideways and upward speed, size, colour. */
const DROPS = [
  { side: -1, out: 62, up: 235, r: 5, start: 0.95 },
  { side: -1, out: 34, up: 310, r: 4, start: 0.85 },
  { side: -1, out: 88, up: 170, r: 3.5, start: 1 },
  { side: -1, out: 18, up: 215, r: 3, start: 0.7 },
  { side: 1, out: 58, up: 265, r: 4.5, start: 0.95 },
  { side: 1, out: 92, up: 185, r: 4, start: 1 },
  { side: 1, out: 30, up: 330, r: 3.5, start: 0.8 },
  { side: 1, out: 14, up: 200, r: 3, start: 0.65 },
] as const
const GRAVITY = 720

function Drop({
  splash,
  scale,
  half,
  side,
  out,
  up,
  r,
  start,
}: {
  splash: SharedValue<number>
  scale: number
  half: number
  side: number
  out: number
  up: number
  r: number
  start: number
}) {
  const style = useAnimatedStyle(() => {
    const t = splash.value * 1.5
    const y = -up * t + (GRAVITY / 2) * t * t
    return {
      // Gone the moment it falls back into the water.
      opacity: t <= 0 || y > 2 ? 0 : 0.95,
      transform: [
        { translateX: side * (half * start + out * t * scale) },
        { translateY: y * scale },
      ],
    }
  })
  return (
    <Animated.View
      style={[
        styles.drop,
        { width: r * 2, height: r * 2, borderRadius: r, marginLeft: -r, marginTop: -r },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  stage: { alignItems: 'center' },
  glow: { position: 'absolute' },
  timer: { position: 'absolute', alignSelf: 'center' },
  cloud: { position: 'absolute', transformOrigin: 'center bottom' },
  // It swells from where it sits in the water.
  foot: { transformOrigin: 'center bottom' },
  // Clipped at the sides only: crests rise above the still-water line.
  water: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  fillDown: { flex: 1, marginTop: -1 },
  waterline: {
    position: 'absolute',
    alignSelf: 'center',
    width: 0,
    height: 0,
    alignItems: 'center',
  },
  foam: { marginTop: -16 },
  ring: { position: 'absolute' },
  drop: { position: 'absolute', backgroundColor: '#FFE3F0' },
  label: { ...Rounded, fontSize: 22, fontWeight: '900', marginTop: 24 },
})
