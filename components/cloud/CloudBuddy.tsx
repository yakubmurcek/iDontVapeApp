/**
 * The cloud as a companion anywhere in the app: its soft body (CloudBody) with
 * its live face (CloudFace), cropped to the cloud. It drops in when its screen
 * opens, floats and rolls like jelly, looks at your finger, and now and then
 * hops, stretches, leans, hums or blows a cloudlet by itself. Tapped it dents
 * where you poked it, giggles and sheds puffs (tapped fast, it cheers); held it
 * purrs and hearts rise. Unlike the Today hero it has no rock or backdrop behind
 * it, so it may tilt and squash freely.
 *
 * `mood` is what the screen wants it to feel. A screen reacts through the ref
 * (CloudBuddyHandle): a cheer, a hello wiggle, a nod, a yawn into sleep. Each
 * borrows the face for a moment and then gives it back to `mood`.
 *
 * Reduce Motion: the cloud stands still; only its face changes.
 */
import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import {
  type GestureResponderEvent,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import type { Fidget } from '@/utils/cloudLife'
import { FREE_SOFT, heightOf } from '@/utils/softBody'

import { CloudBody } from './CloudBody'
import { CloudFace } from './CloudFace'
import { useCloudFx } from './CloudFx'
import { ART_SIZE, type CloudMood } from './faceShapes'
import { useGaze } from './gaze'
import { useFidgets } from './useFidgets'
import { usePet } from './usePet'
import { useSoftBody } from './useSoftBody'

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
  /** One of its idle moves, now. */
  fidget: (f: Fidget) => void
}

type Step = readonly [CloudMood | null, number]

/** Moods it plays about in, and bounces in with. Not after a slip ('soft') and not asleep. */
const PLAYFUL: readonly CloudMood[] = ['calm', 'happy', 'excited', 'proud']
/** Dropping in: how long after the screen opens, and how long the fall takes. */
const ARRIVE_DELAY_MS = 160
const ARRIVE_MS = 330
/** From mounting until the drop-in has settled: a cheer or a wiggle waits for it. */
const SETTLED_MS = ARRIVE_DELAY_MS + ARRIVE_MS + 160
/** From the start of a hop to its first touchdown, after its own delay. */
const HOP_RISE_MS = 230
const HOP_FALL_MS = 210
/** This many taps, each within COMBO_MS of the last, make it cheer. */
const COMBO = 4
const COMBO_MS = 700
/** The halo's resting glow. */
const GLOW_REST = 0.16
const HEART_MS = 380
const Z_MS = 2100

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
    /**
     * Its own life: drops in, looks aside and at your finger, fidgets. Off
     * where it has a job to do (breathing with the user).
     */
    lively?: boolean
    /** Falls into place when it first shows. Off where the screen brings it in. */
    dropsIn?: boolean
    /** Little room around it (it peeks out of a window): nothing flies far. */
    snug?: boolean
    accessibilityLabel?: string
  }
>(function CloudBuddy(
  {
    size,
    mood = 'calm',
    style,
    onPress,
    float: floatProp = true,
    lively = true,
    dropsIn = true,
    snug = false,
    accessibilityLabel = 'Your cloud',
  },
  ref,
) {
  // Covered by another screen or a sheet, its loops and timers rest.
  const active = useIsFocused()
  const float = floatProp && active
  const still = useReducedMotion()
  /** Decided once, as it mounts. */
  const [drops] = useState(() => lively && dropsIn && !still && PLAYFUL.includes(mood))
  const height = (size * CROP.height) / CROP.width
  const scale = size / CROP.width
  const root = useRef<View>(null)

  const bob = useSharedValue(0)
  /** Squash (+) and stretch (-), 1 = the full tap pop. */
  const pop = useSharedValue(0)
  /** Lift off the ground in points (a hop). */
  const lift = useSharedValue(0)
  const tilt = useSharedValue(0)
  /** A slow squish while being petted. */
  const purr = useSharedValue(0)
  /** 0 above its place and unseen, 1 landed. Set only for the drop-in. */
  const arrived = useSharedValue(drops ? 0 : 1)
  const glow = useSharedValue(GLOW_REST)

  const look = useGaze(root, lively && active && !still)
  const rise = useDerivedValue(
    () => (lift.value + 4 * bob.value + (1 - arrived.value) * size * 0.22) / scale,
  )
  const soft = useSoftBody({ limits: FREE_SOFT, active, still, rise, tilt, look: look.x })
  const { pokeAt, sway } = soft
  const { play: fx, behind, front } = useCloudFx(size, still, snug)
  const land = useCallback(() => fx('puff', 7), [fx])
  /** Lights up the halo and lets it fade. */
  const shine = useCallback(
    (ms = 900) => {
      glow.value = withSequence(
        withTiming(0.95, { duration: 220 }),
        withDelay(ms, withTiming(GLOW_REST, { duration: 700 })),
      )
    },
    [glow],
  )

  // A moment: a list of faces played in order, then back to `mood` (null).
  // `hold` keeps the last face (sleep) until the screen's mood changes.
  const [moment, setMoment] = useState<CloudMood | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  /** A held moment (asleep) is on: the next screen mood wakes it. */
  const held = useRef(false)
  const [asleep, setAsleep] = useState(false)
  /** Until when a moment plays: it does not fidget over one. */
  const busyUntil = useRef(0)
  const play = useCallback((steps: readonly Step[], hold = false) => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    held.current = hold
    setAsleep(false)
    let at = 0
    for (const [m, ms] of steps) {
      timers.current.push(setTimeout(() => setMoment(m), at))
      at += ms
    }
    busyUntil.current = Date.now() + at + 600
    timers.current.push(setTimeout(() => (hold ? setAsleep(true) : setMoment(null)), at))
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
    setAsleep(false)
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
  /** `puffs`: kick up a few at the first touchdown, from the animation itself. */
  const hop = useCallback(
    (pt: number, delay = 90, puffs = false) => {
      if (still) return
      lift.value = withDelay(
        delay,
        withSequence(
          withTiming(pt, { duration: HOP_RISE_MS, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: HOP_FALL_MS, easing: Easing.in(Easing.quad) }, (finished) => {
            if (finished && puffs) runOnJS(land)()
          }),
          withTiming(pt * 0.3, { duration: 130, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 130, easing: Easing.in(Easing.quad) }),
        ),
      )
    },
    [land, lift, still],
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

  // Dropping in: it falls the last bit, squashes and sheds a few puffs.
  // Once, when it first shows; coming back to a screen finds it in place.
  const settledAt = useRef(0)
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (waiting.current && clearTimeout(waiting.current)), [])
  /** Runs a big move now, or once it has landed. */
  const whenDown = useCallback((move: () => void) => {
    if (waiting.current) clearTimeout(waiting.current)
    const wait = settledAt.current - Date.now()
    if (wait > 0) waiting.current = setTimeout(move, wait)
    else move()
  }, [])
  const landed = useCallback(() => {
    squish(0.7)
    fx('puff', 7)
  }, [fx, squish])
  useEffect(() => {
    if (!drops) return
    settledAt.current = Date.now() + SETTLED_MS
    arrived.value = withDelay(
      ARRIVE_DELAY_MS,
      withTiming(1, { duration: ARRIVE_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(landed)()
      }),
    )
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Asleep, a z drifts up now and then.
  useEffect(() => {
    if (!asleep || still || !active) return
    fx('z')
    const t = setInterval(() => fx('z'), Z_MS)
    return () => clearInterval(t)
  }, [active, asleep, fx, still])

  const petting = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopHearts = useCallback(() => {
    if (petting.current) clearInterval(petting.current)
    petting.current = null
  }, [])
  useEffect(() => stopHearts, [stopHearts])
  const pet = usePet({
    onStart: () => {
      play([['happy', 60_000]])
      if (still) return
      purr.value = withRepeat(
        withTiming(1, { duration: 260, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      )
      glow.value = withTiming(0.95, { duration: 500 })
      stopHearts()
      fx('heart', 2)
      petting.current = setInterval(() => fx('heart'), HEART_MS)
    },
    onEnd: () => {
      stopHearts()
      cancelAnimation(purr)
      purr.value = withTiming(0, { duration: 160 })
      play([['giggle', 1100]])
      squish(0.8)
      shine(200)
    },
  })

  /** A finger on it dents it there, before anything else happens. */
  const onTouch = useCallback(
    (e: GestureResponderEvent) => {
      const { locationX, locationY } = e.nativeEvent
      if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return
      pokeAt(heightOf(CROP.top + locationY / scale), (locationX / size) * 2 - 1)
    },
    [pokeAt, scale, size],
  )

  const taps = useRef({ count: 0, at: 0 })
  const onTap = useCallback(() => {
    onPress?.()
    const now = Date.now()
    const count = now - taps.current.at < COMBO_MS ? taps.current.count + 1 : 1
    taps.current = { count: count >= COMBO ? 0 : count, at: now }
    if (count >= COMBO) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      play([['excited', 1500]])
      hop(size * 0.16, 60, true)
      rock(2)
      shine(900)
      fx('spark', 10)
      return
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    play([['giggle', 1300]])
    squish(0.7)
    rock(1)
    fx('puff', 4)
  }, [fx, hop, onPress, play, rock, shine, size, squish])

  const fidget = useCallback(
    (f: Fidget) => {
      const side = Math.random() < 0.5 ? -1 : 1
      switch (f) {
        case 'hop':
          squish(0.5)
          hop(size * 0.08, 90, true)
          return
        case 'lean':
          // Curious: tips over to one side, looks, and rocks back.
          play([['surprised', 500]])
          tilt.value = withSequence(
            withSpring(side * 1.5, { stiffness: 90, damping: 11 }),
            withDelay(650, withSpring(0, { stiffness: 140, damping: 8 })),
          )
          return
        case 'stretch':
          play([
            ['yawn', 750],
            ['happy', 700],
          ])
          pop.value = withSequence(
            withTiming(0.35, { duration: 260, easing: Easing.inOut(Easing.quad) }),
            withTiming(-0.75, { duration: 520, easing: Easing.inOut(Easing.quad) }),
            withSpring(0, { stiffness: 150, damping: 7, mass: 0.7 }),
          )
          return
        case 'hum':
          play([['happy', 1900]])
          sway(side, 0.7)
          rock(3, 0.5)
          return
        case 'blow':
          // Breathes in and swells, then blows a cloudlet out to the side.
          play([
            ['breatheIn', 700],
            ['breatheOut', 650],
          ])
          pop.value = withSequence(
            withTiming(-0.5, { duration: 700, easing: Easing.inOut(Easing.quad) }),
            withTiming(0.4, { duration: 160, easing: Easing.out(Easing.quad) }),
            withSpring(0, { stiffness: 160, damping: 9 }),
          )
          timers.current.push(
            setTimeout(() => {
              fx('blow', 1, side)
              sway(-side, 0.6)
            }, 720),
          )
      }
    },
    [fx, hop, play, pop, rock, size, squish, sway, tilt],
  )
  useImperativeHandle(
    ref,
    () => ({
      feel: (m, ms = 1400) => play([[m, ms]]),
      cheer: (m = 'excited') =>
        whenDown(() => {
          play([[m, 1600]])
          squish(1)
          hop(size * 0.16, 90, true)
          rock(1, 0.6)
          shine(1000)
          fx('spark', 9)
        }),
      wiggle: (m = 'happy') =>
        whenDown(() => {
          play([[m, 1500]])
          rock(3)
          shine(500)
        }),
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
      fidget,
    }),
    [fidget, fx, hop, play, pop, rock, shine, size, squish, still, tilt, whenDown],
  )

  useFidgets(
    lively && active && !still && PLAYFUL.includes(mood),
    () => held.current || Date.now() < busyUntil.current,
    fidget,
    snug,
  )

  const body = useAnimatedStyle(() => ({
    opacity: interpolate(arrived.value, [0, 0.5], [0, 1], 'clamp'),
    transform: [
      {
        translateY:
          -4 * bob.value -
          10 * Math.max(0, -pop.value) -
          lift.value -
          (1 - arrived.value) * size * 0.22,
      },
      { rotate: `${4 * tilt.value}deg` },
      { scaleX: 1 + 0.012 * bob.value + 0.08 * pop.value + 0.035 * purr.value },
      { scaleY: 1 - 0.012 * bob.value - 0.1 * pop.value - 0.04 * purr.value },
    ],
  }))

  return (
    <Pressable
      ref={root}
      onPressIn={onTouch}
      onPress={onTap}
      onLongPress={pet.start}
      onPressOut={pet.stop}
      delayLongPress={350}
      style={[{ width: size, height }, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {behind}
      <Animated.View style={[{ width: size, height, transformOrigin: 'center bottom' }, body]}>
        <View style={{ position: 'absolute', left: -CROP.left * scale, top: -CROP.top * scale }}>
          <CloudBody
            width={ART_SIZE.width * scale}
            soft={soft}
            still={still}
            glow={glow}
          >
            <CloudFace
              mood={moment ?? mood}
              still={still}
              blinks={active}
              glances={lively}
              look={look}
            />
          </CloudBody>
        </View>
      </Animated.View>
      {front}
    </Pressable>
  )
})
