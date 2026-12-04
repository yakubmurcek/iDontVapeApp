/**
 * The cloud as a companion anywhere in the app: the faceless cloud art cropped
 * to the cloud, with its live face (CloudFace). It floats and breathes on its
 * own, glances around, giggles and hops when tapped, and purrs while held.
 * Unlike the Today hero it has no rock or backdrop behind it, so it may tilt
 * and squash freely.
 *
 * `mood` is what the screen wants it to feel. A screen reacts through the ref
 * (CloudBuddyHandle): a cheer, a hello wiggle, a nod, a yawn into sleep. Each
 * borrows the face for a moment and then gives it back to `mood`.
 */
import * as Haptics from 'expo-haptics'
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Image, Pressable, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { CloudFace } from './CloudFace'
import { ART_SIZE, type CloudMood } from './faceShapes'
import { usePet } from './usePet'

const BODY = require('@/assets/images/cloud/cloud-body-blank.png')
/** The cloud's box inside the art (alpha bounding box). */
const CROP = { left: 180, top: 72, width: 474, height: 300 } as const

/** Moments a screen can play. Each takes the face for a while, then lets go. */
export interface CloudBuddyHandle {
  /** The face only, for `ms`. */
  feel: (mood: CloudMood, ms?: number) => void
  /** A big happy hop: you did it. */
  cheer: (mood?: CloudMood) => void
  /** Rocks side to side: hello, or "yes!". */
  wiggle: (mood?: CloudMood) => void
  /** A small dip, like a nod: "I hear you". */
  nod: (mood?: CloudMood) => void
  /** Yawns and falls asleep, and stays asleep until `mood` changes. */
  sleep: () => void
}

type Step = readonly [CloudMood | null, number]

export const CloudBuddy = forwardRef<
  CloudBuddyHandle,
  {
    /** Width in points; height follows the cloud's shape. */
    size: number
    mood?: CloudMood
    style?: StyleProp<ViewStyle>
    onPress?: () => void
    /** Bob up and down on its own. */
    float?: boolean
    /** Look aside now and then. */
    glances?: boolean
    /**
     * On screen. False (a screen under another in a stack) rests the float
     * and the face's blink and glance timers; the cloud stays as it is.
     */
    active?: boolean
    accessibilityLabel?: string
  }
>(function CloudBuddy(
  {
    size,
    mood = 'calm',
    style,
    onPress,
    float: floatProp = true,
    glances = true,
    active = true,
    accessibilityLabel = 'Your cloud',
  },
  ref,
) {
  const float = floatProp && active
  const still = useReducedMotion()
  const [bodyShown, setBodyShown] = useState(false)
  const height = (size * CROP.height) / CROP.width
  const scale = size / CROP.width

  const bob = useSharedValue(0)
  /** Squash (+) and stretch (-), 1 = the full tap pop. */
  const pop = useSharedValue(0)
  /** Lift off the ground in points (a hop). */
  const lift = useSharedValue(0)
  const tilt = useSharedValue(0)
  /** A slow squish while being petted. */
  const purr = useSharedValue(0)

  // A moment: a list of faces played in order, then back to `mood` (null).
  // `hold` keeps the last face (sleep) until the screen's mood changes.
  const [moment, setMoment] = useState<CloudMood | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  /** A held moment (asleep) is on: the next screen mood wakes it. */
  const held = useRef(false)
  const play = useCallback((steps: readonly Step[], hold = false) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    held.current = hold
    let at = 0
    for (const [m, ms] of steps) {
      timers.current.push(setTimeout(() => setMoment(m), at))
      at += ms
    }
    if (!hold) timers.current.push(setTimeout(() => setMoment(null), at))
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  // A new screen mood ends a held moment (a sleeping cloud wakes to it and
  // sits up). Only then: a screen often changes the mood and plays a move in
  // the same tap, and resetting here would cancel that move.
  useEffect(() => {
    if (!held.current) return
    held.current = false
    timers.current.forEach(clearTimeout)
    timers.current = []
    setMoment(null)
    pop.value = withSpring(0)
    tilt.value = withSpring(0)
  }, [mood, pop, tilt])

  useEffect(() => {
    if (still || !float) return
    bob.value = withRepeat(
      withTiming(1, { duration: 1900, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    )
    return () => {
      cancelAnimation(bob)
      bob.value = 0
    }
  }, [bob, float, still])

  const squish = useCallback(
    (strength: number) => {
      if (still) return
      pop.value = withSequence(
        withTiming(strength, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(0, { stiffness: 180, damping: 7, mass: 0.7 }),
      )
    },
    [pop, still],
  )
  const hop = useCallback(
    (pt: number, delay = 90) => {
      if (still) return
      lift.value = withDelay(
        delay,
        withSequence(
          withTiming(pt, { duration: 230, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: 210, easing: Easing.in(Easing.quad) }),
          withTiming(pt * 0.3, { duration: 130, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
        ),
      )
    },
    [lift, still],
  )
  const rock = useCallback(
    (times: number, deg = 1) => {
      if (still) return
      const swing = (to: number) =>
        withTiming(to, { duration: 150, easing: Easing.inOut(Easing.sin) })
      const steps = []
      for (let i = 0; i < times; i++) steps.push(swing(deg), swing(-deg))
      tilt.value = withSequence(...steps, withSpring(0, { stiffness: 160, damping: 8 }))
    },
    [still, tilt],
  )

  useImperativeHandle(
    ref,
    () => ({
      feel: (m, ms = 1400) => play([[m, ms]]),
      cheer: (m = 'excited') => {
        play([[m, 1600]])
        squish(1)
        hop(size * 0.09)
        rock(1, 0.6)
      },
      wiggle: (m = 'happy') => {
        play([[m, 1500]])
        rock(3)
      },
      nod: (m) => {
        if (m) play([[m, 1400]])
        if (still) return
        pop.value = withSequence(
          withTiming(0.45, { duration: 160, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 260, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.3, { duration: 160, easing: Easing.out(Easing.quad) }),
          withSpring(0, { stiffness: 200, damping: 12 }),
        )
      },
      sleep: () => {
        play(
          [
            ['yawn', 900],
            ['sleepy', 1],
          ],
          true,
        )
        if (still) return
        // Stretch up with the yawn, then settle down heavy.
        pop.value = withSequence(
          withTiming(-0.6, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(0.35, { duration: 500, easing: Easing.inOut(Easing.quad) }),
          withSpring(0.15, { stiffness: 90, damping: 14 }),
        )
        tilt.value = withDelay(700, withSpring(0.6, { stiffness: 60, damping: 12 }))
      },
    }),
    [hop, play, pop, rock, size, squish, still, tilt],
  )

  const pet = usePet({
    onStart: () => {
      play([['happy', 60_000]])
      if (still) return
      purr.value = withRepeat(
        withTiming(1, { duration: 260, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      )
    },
    onEnd: () => {
      cancelAnimation(purr)
      purr.value = withTiming(0, { duration: 160 })
      play([['giggle', 1100]])
      squish(0.8)
    },
  })

  const onTap = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress?.()
    play([['giggle', 1300]])
    squish(1)
    rock(1)
  }, [onPress, play, rock, squish])

  const body = useAnimatedStyle(() => ({
    transform: [
      { translateY: -4 * bob.value - 10 * Math.max(0, -pop.value) - lift.value },
      { rotate: `${4 * tilt.value}deg` },
      { scaleX: 1 + 0.012 * bob.value + 0.08 * pop.value + 0.035 * purr.value },
      { scaleY: 1 - 0.012 * bob.value - 0.1 * pop.value - 0.04 * purr.value },
    ],
  }))

  return (
    <Pressable
      onPress={onTap}
      onLongPress={pet.start}
      onPressOut={pet.stop}
      delayLongPress={350}
      style={[{ width: size, height }, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[{ width: size, height, transformOrigin: 'center bottom' }, body]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: -CROP.left * scale,
            top: -CROP.top * scale,
            width: ART_SIZE.width * scale,
            height: ART_SIZE.height * scale,
          }}
        >
          <Image
            source={BODY}
            style={{ width: ART_SIZE.width * scale, height: ART_SIZE.height * scale }}
            onLoadEnd={() => setBodyShown(true)}
          />
          {/* Not before the body is drawn: a face alone would float in the sky
              for the frames the picture takes to load (a new screen sliding in).
              onLoadEnd also fires if it fails, so the cloud never loses its face. */}
          {bodyShown ? (
            <CloudFace
              mood={moment ?? mood}
              still={still}
              blinks={active}
              glances={glances}
            />
          ) : null}
        </Animated.View>
      </Animated.View>
    </Pressable>
  )
})
