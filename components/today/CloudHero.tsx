/**
 * The cloud scene at the top of Today: a rendered stage picture that breathes
 * slowly, under a sky the user fills: one star per closed day and a brighter
 * one per craving beaten (utils/dailyLoop.ts `starField`, F16). Earned stars
 * are drawn as four-point sparkles with a soft glow (lilac for a day, warm for
 * a craving), so they never read as the small dots painted into the scene. A
 * new star flies up from the cloud on a short arc, lands with a small pop and
 * a success haptic (F14). Nothing removes a star; a slip never does. With `scrollY` it moves in
 * parallax (lags behind the content) and stretches when the list is pulled
 * down, like a header photo in a native iOS app. The picture's own alpha
 * fades out at the top and bottom, so it melts into whatever sky is behind it.
 *
 * The cloud is alive on its own layer, over a backdrop of sky and rock
 * (both cut by scripts/cut-cloud-layers.py): it floats up and settles on a
 * slow sine, breathes (a soft squash and stretch from where it rests, on a
 * slightly different rhythm, so the two drift in and out of step), and a soft
 * contact shadow on the rock thins as it lifts. It lifts at most 10 pt, which
 * shows sky over the rock's clean top edge. A tap makes it boing: it squashes,
 * hops up stretched, lands with a squish and a soft haptic, and bounces once
 * more, smaller. When an earned star lands it does the same, gentler.
 * Held, it purrs (soft haptics, a slow squish, eyes squeezed happy, hearts) and
 * giggles when let go; "I'm in" on the Today card makes it cheer
 * (`cheerKey`). Its face wakes up when the app opens and glances about.
 * Its body is soft (components/cloud/CloudBody.tsx, within HERO_SOFT), it looks
 * at your finger, fidgets by itself, lights up from behind when it is happy, and
 * is startled when the list is pulled down.
 * Off screen (another screen or a sheet on top, or `active` false) its loops and face timers rest.
 * With Reduce Motion the cloud stays still (stars still land, haptics stay).
 *
 * The stage picture is keyed to the highest TOTAL vape-free days ever
 * reached (`stageIndex`, utils/dailyLoop.ts `cloudStageIndex`), never the
 * current run, so a slip never makes the cloud regress (F10). Every stage
 * uses the interim art cut from the owner's reference until his five stage
 * renders (day 1 → day 90) arrive; then they go into `STAGE_ART`, split into
 * layers by the script (a stage without layers shows its flat picture).
 */
import { CLOUD_BODIES, CloudBody } from '@/components/cloud/CloudBody'
import { CloudFace } from '@/components/cloud/CloudFace'
import { SPARKLE_PATH, useCloudFx } from '@/components/cloud/CloudFx'
import { useGaze } from '@/components/cloud/gaze'
import { useFidgets } from '@/components/cloud/useFidgets'
import { usePet } from '@/components/cloud/usePet'
import { useSoftBody } from '@/components/cloud/useSoftBody'
import type { CloudMood } from '@/components/cloud/faceShapes'
import { Night } from '@/constants/Colors'
import {
  CLOUD_MOTION,
  CLOUD_REACH,
  INTERIM_CLOUD,
  resolveStageArt,
  STAGE_ART_NAMES,
  type StageArt,
  type StageArtName,
} from '@/utils/cloudArt'
import { useDaylight } from '@/hooks/useDaylight'
import type { Light } from '@/utils/daylight'
import type { Fidget } from '@/utils/cloudLife'
import type { StarCounts, StarSpec } from '@/utils/dailyLoop'
import { HERO_SOFT, heightOf } from '@/utils/softBody'
import { useIsFocused } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'
import React, { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  AppState,
  type GestureResponderEvent,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
} from 'react-native'
import Svg, {
  Circle,
  Defs,
  Image as SvgImage,
  LinearGradient,
  Mask,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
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

export const HERO_RATIO = 852 / 478

/** The interim scene in each light (scripts/make-daylight-art.py). */
const BACKDROPS: Record<Light, ImageSourcePropType> = {
  dawn: require('@/assets/images/cloud/scene-backdrop-dawn.png'),
  day: require('@/assets/images/cloud/scene-backdrop-day.png'),
  dusk: require('@/assets/images/cloud/scene-backdrop-dusk.png'),
  night: require('@/assets/images/cloud/scene-backdrop-night.png'),
}

/** Each art set: the flat scene, and the same scene split into layers. */
const ART: Record<StageArtName, StageArt<ImageSourcePropType>> = {
  interim: {
    flat: require('@/assets/images/cloud/scene-interim.png'),
    body: CLOUD_BODIES.dusk,
    backdrop: BACKDROPS.dusk,
    shadow: require('@/assets/images/cloud/cloud-shadow.png'),
    cloud: INTERIM_CLOUD,
  },
}

/** One entry per cloud stage (CLOUD_STAGE_DAYS), from utils/cloudArt.ts. */
const STAGE_ART = STAGE_ART_NAMES.map((name) => ART[name])

/** Cloud motion. Sine easing both ways, so a loop never snaps at its ends. */
const FLOAT_PT = 8
/** One rise (or one settle): a full float is 3.5 s. */
const FLOAT_HALF_MS = 1750
/** Breathing runs a little slower than the float, so they never lock in step. */
const BREATH_HALF_MS = 2300
/** Squash and stretch, each way from rest (2.5% peak to peak). */
const BREATH_AMOUNT = CLOUD_MOTION.breath
/**
 * A boing (tap, star landing): how much a full squash widens and flattens the
 * cloud, and how much a full hop stretches it. Squash never goes below rest, so
 * the cloud is never narrower than its breath: a narrower cloud would uncover
 * the filled-in hole in the backdrop (scripts/cut-cloud-layers.py).
 */
const SQUASH_WIDEN = CLOUD_MOTION.squashWiden
const SQUASH_FLATTEN = 0.08
const HOP_STRETCH = CLOUD_MOTION.hopStretch
/**
 * How high a full hop goes from rest. It shrinks as the float rises, so the
 * cloud never lifts more than 10 pt: the cut-out art was only checked up to
 * that lift.
 */
const HOP_PT = 7
const HOP_AT_TOP = 2 / 7
// Stars are laid out to clear the cloud's furthest pose (CLOUD_REACH), so no
// pose may go past it. The worklet also clamps, for overlapping boings.
if (
  __DEV__ &&
  (FLOAT_PT + HOP_PT * HOP_AT_TOP > CLOUD_REACH.liftPt + 1e-9 ||
    (1 + BREATH_AMOUNT) * (1 + SQUASH_WIDEN) > CLOUD_REACH.widen ||
    (1 + BREATH_AMOUNT) * (1 + HOP_STRETCH) > CLOUD_REACH.stretch)
) {
  throw new Error('CloudHero: motion exceeds CLOUD_REACH')
}
/** Boing timing, ms: press, rise, fall, then the smaller second bounce. */
const BOING = { press: 90, rise: 230, fall: 210, land: 70, settle: 150, rise2: 130, fall2: 130 }
/** A whole boing, from the press to the end of the second bounce. */
const BOING_MS = BOING.press + BOING.rise + BOING.fall + BOING.land + BOING.rise2 + BOING.fall2
/** The halo behind the cloud, at rest. */
const GLOW_REST = 0.14
/** A pull this far down startles it. */
const PULL_PT = 56
const HEART_MS = 380
const landHaptic = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {})

/** Where a new star starts its flight: the top of the cloud, in percent. */
const LAUNCH = { x: 50, y: 30 }
const ARRIVE_DELAY_MS = 350
const ARRIVE_MS = 950
const POP_MS = 420

/** How much wider than the star its glow is. */
const HALO = 2.2
const STAR_LOOK = {
  day: { fill: Night.lilac, glow: Night.lilac },
  craving: { fill: '#FFF4D6', glow: '#FFF4D6' },
} as const
const NO_STARS: StarSpec[] = []
const NO_STARS_KEYS: readonly string[] = []

export function CloudHero({
  width,
  scrollY,
  stars = NO_STARS,
  counts,
  arriving = NO_STARS_KEYS,
  stageIndex = 0,
  mood = 'calm',
  cheerKey = 0,
  active: activeProp = true,
  dragging,
  softSides = false,
}: {
  width: number
  scrollY?: SharedValue<number>
  stars?: StarSpec[]
  /** How many stars were earned in all, for the label. */
  counts?: StarCounts
  /** Keys of stars that just appeared: they fly in, the first one with a haptic. */
  arriving?: readonly string[]
  stageIndex?: number
  /** How the cloud feels on this screen; taps, stars and waking borrow the face briefly. */
  mood?: CloudMood
  /** Bump it to make the cloud cheer (the user just committed to today). */
  cheerKey?: number
  /** False while something in its own screen covers it. A screen or sheet on top it sees itself. */
  active?: boolean
  /** A finger is dragging the list: only then does a pull startle it. */
  dragging?: SharedValue<boolean>
  /** Fade the scene out at its left and right, for a hero narrower than the screen. */
  softSides?: boolean
}) {
  const active = useIsFocused() && activeProp
  const reduceMotion = useReducedMotion()
  const light = useDaylight()
  const art = resolveStageArt(STAGE_ART, stageIndex)
  /** The interim art comes in every light; a stage's own render only as painted. */
  const interim = art.kind === 'layers' && art.backdrop === BACKDROPS.dusk
  const backdrop = interim || art.kind !== 'layers' ? BACKDROPS[light] : art.backdrop
  const layered = art.kind === 'layers'
  const height = width / HERO_RATIO
  // Squash, stretch and the shadow's narrowing all pivot on the contact point.
  const place = art.kind === 'layers' ? art.cloud : INTERIM_CLOUD
  const contactOrigin = {
    transformOrigin: [place.contactX * width, place.contactY * height, 0],
  }

  // Flat fallback: the whole picture breathes a little.
  const breath = useSharedValue(0)
  // Layered: the cloud's own motion. 0..1 each; see the constants above.
  const float = useSharedValue(0)
  const breathing = useSharedValue(0)
  const squash = useSharedValue(0)
  const hop = useSharedValue(0)
  // Until when a star's boing is scheduled or playing: a tap then only buzzes,
  // so it never replaces the cloud's reaction to the star.
  const starBoingUntil = React.useRef(0)
  /** Until when a moment plays: it does not fidget over one. */
  const busyUntil = useRef(0)

  const root = useRef<View>(null)
  const pxPerPt = 852 / width
  const lift = useDerivedValue(() =>
    Math.min(
      CLOUD_REACH.liftPt,
      FLOAT_PT * float.value + HOP_PT * hop.value * (1 - (1 - HOP_AT_TOP) * float.value),
    ),
  )
  const rise = useDerivedValue(() => lift.value * pxPerPt)
  const look = useGaze(root, active && layered && !reduceMotion)
  const soft = useSoftBody({
    limits: HERO_SOFT,
    active: active && layered,
    still: reduceMotion,
    rise,
    look: look.x,
  })
  const { pokeAt, sway } = soft
  const glow = useSharedValue(GLOW_REST)
  const cloudWidth = (place.right - place.left) * width
  const { play: fx, behind, front } = useCloudFx(cloudWidth, reduceMotion || !layered)
  const shine = useCallback(
    (ms = 900) => {
      glow.value = withSequence(
        withTiming(0.95, { duration: 240 }),
        withDelay(ms, withTiming(GLOW_REST, { duration: 800 })),
      )
    },
    [glow],
  )

  /**
   * A boing at `strength` (0..1), after `delay` ms: squash, hop up stretched,
   * land with a squish, one smaller bounce, settle. Both values stay >= 0, so
   * the cloud never sinks into the rock or narrows past its breath. `onLand`
   * runs at the first touchdown, from the animation itself, so a haptic stays
   * in step with the motion and a re-tap mid-air cancels it with the fall.
   */
  const boing = useCallback(
    (strength: number, delay: number, onLand?: () => void) => {
      const out = (to: number, duration: number) =>
        withTiming(to, { duration, easing: Easing.out(Easing.quad) })
      const down = (duration: number) => withTiming(0, { duration, easing: Easing.in(Easing.quad) })
      squash.value = withDelay(
        delay,
        withSequence(
          out(strength, BOING.press),
          withTiming(0, { duration: 110, easing: Easing.out(Easing.cubic) }),
          withDelay(BOING.rise + BOING.fall - 110, out(0.75 * strength, BOING.land)),
          withTiming(0, { duration: BOING.settle, easing: Easing.out(Easing.cubic) }),
          withDelay(BOING.rise2 + BOING.fall2 - BOING.settle, out(0.3 * strength, 60)),
          withSpring(0, { stiffness: 300, damping: 14, mass: 0.6, overshootClamping: true }),
        ),
      )
      hop.value = withDelay(
        delay + BOING.press,
        withSequence(
          withTiming(strength, { duration: BOING.rise, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: BOING.fall, easing: Easing.in(Easing.quad) }, (finished) => {
            if (finished && onLand) runOnJS(onLand)()
          }),
          withDelay(BOING.land, out(0.32 * strength, BOING.rise2)),
          down(BOING.fall2),
        ),
      )
    },
    [hop, squash],
  )

  useEffect(() => {
    if (reduceMotion || !active) return
    const loop = (half: number) =>
      withRepeat(withTiming(1, { duration: half, easing: Easing.inOut(Easing.sin) }), -1, true)
    if (layered) {
      float.value = loop(FLOAT_HALF_MS)
      breathing.value = withDelay(500, loop(BREATH_HALF_MS))
    } else {
      breath.value = loop(4200)
    }
    return () => {
      // Also stops a boing in flight when Reduce Motion turns on.
      for (const v of [breath, float, breathing, squash, hop]) {
        cancelAnimation(v)
        v.value = 0
      }
    }
  }, [active, breath, breathing, float, hop, layered, reduceMotion, squash])

  // A star landing: a gentler boing as it touches down (its own haptic is the
  // star's success tap).
  const arrivingKey = arriving.join(',')
  useEffect(() => {
    if (!arrivingKey || reduceMotion || !layered) return
    starBoingUntil.current = Date.now() + ARRIVE_DELAY_MS + ARRIVE_MS + BOING_MS
    boing(0.7, ARRIVE_DELAY_MS + ARRIVE_MS)
  }, [arrivingKey, boing, layered, reduceMotion])

  // A moment: a mood the face borrows for a while, then gives back. A list of
  // steps plays in order (waking up); a new moment replaces the old one.
  const [moment, setMoment] = useState<CloudMood | null>(null)
  const momentTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  const play = useCallback((steps: readonly (readonly [CloudMood | null, number])[]) => {
    momentTimers.current.forEach(clearTimeout)
    momentTimers.current = []
    let at = 0
    for (const [m, ms] of steps) {
      momentTimers.current.push(setTimeout(() => setMoment(m), at))
      at += ms
    }
    busyUntil.current = Date.now() + at + 600
    momentTimers.current.push(setTimeout(() => setMoment(null), at))
  }, [])
  useEffect(() => () => momentTimers.current.forEach(clearTimeout), [])

  const activeRef = useRef(active)
  activeRef.current = active

  // Opening the app wakes it: asleep, eyes pop open, a happy beat, a little hop.
  const wake = useCallback(() => {
    play([
      ['sleepy', 1100],
      ['surprised', 380],
      ['excited', 1100],
    ])
    if (reduceMotion || !layered) return
    boing(0.45, 1100)
    fx('z')
  }, [boing, fx, layered, play, reduceMotion])
  // Only on mount and on a real return from the background (not Control
  // Center, a system alert or a purchase sheet, which only go 'inactive'),
  // and only while Today is in view. Through a ref, so a Reduce Motion change
  // never replays it.
  const wakeRef = useRef(wake)
  wakeRef.current = wake
  useEffect(() => {
    if (activeRef.current) wakeRef.current()
    let last = AppState.currentState
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && last === 'background' && activeRef.current) wakeRef.current()
      last = s
    })
    return () => sub.remove()
  }, [])

  /** The end of a fall: a soft tap, and puffs from under the cloud. */
  const touchDown = useCallback(() => {
    landHaptic()
    fx('puff', 7)
  }, [fx])

  // "I'm in": a cheer, the biggest boing. Once per bump of the key.
  const cheered = useRef(cheerKey)
  useEffect(() => {
    if (!cheerKey || cheerKey === cheered.current) return
    cheered.current = cheerKey
    play([['excited', 1600]])
    if (reduceMotion || !layered) return
    shine(1100)
    fx('spark', 10)
    if (Date.now() >= starBoingUntil.current) boing(1, 0, touchDown)
  }, [boing, cheerKey, fx, layered, play, reduceMotion, shine, touchDown])

  // Held: purr, then a giggle and a small boing when let go.
  const petting = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopHearts = useCallback(() => {
    if (petting.current) clearInterval(petting.current)
    petting.current = null
  }, [])
  useEffect(() => stopHearts, [stopHearts])
  const pet = usePet({
    onStart: () => {
      play([['happy', 60_000]])
      if (!reduceMotion && layered) {
        glow.value = withTiming(0.95, { duration: 500 })
        stopHearts()
        fx('heart', 2)
        petting.current = setInterval(() => fx('heart'), HEART_MS)
      }
      // A landing star's boing keeps the body; the face still purrs.
      if (reduceMotion || !layered || Date.now() < starBoingUntil.current) return
      squash.value = withRepeat(
        withTiming(0.4, { duration: 260, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      )
    },
    onEnd: () => {
      stopHearts()
      play([['giggle', 1100]])
      if (!reduceMotion && layered) shine(200)
      if (reduceMotion || !layered || Date.now() < starBoingUntil.current) return
      cancelAnimation(squash)
      squash.value = withTiming(0, { duration: 120 })
      boing(0.6, 120, touchDown)
    },
  })

  // A star landing makes it light up.
  useEffect(() => {
    if (!arrivingKey) return
    const t = setTimeout(
      () => {
        play([['excited', 1500]])
        if (reduceMotion || !layered) return
        shine(900)
        fx('spark', 7)
      },
      reduceMotion ? 0 : ARRIVE_DELAY_MS + ARRIVE_MS,
    )
    return () => clearTimeout(t)
  }, [arrivingKey, fx, layered, play, reduceMotion, shine])

  const onCloudTap = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    play([['giggle', 1300]])
    if (reduceMotion || Date.now() < starBoingUntil.current) return
    boing(1, 0, touchDown)
  }, [boing, play, reduceMotion, touchDown])
  /** The finger dents it where it lands, before the boing. */
  const onCloudTouch = useCallback(
    (e: GestureResponderEvent) => {
      const { locationX, locationY } = e.nativeEvent
      if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return
      pokeAt(heightOf((place.top * height + locationY) * pxPerPt), (locationX / cloudWidth) * 2 - 1)
    },
    [cloudWidth, height, place.top, pokeAt, pxPerPt],
  )

  // Idle life, inside the room the scene leaves it.
  const fidget = useCallback(
    (f: Fidget) => {
      const side = Math.random() < 0.5 ? -1 : 1
      switch (f) {
        case 'hop':
          boing(0.5, 0, () => fx('puff', 5))
          return
        case 'lean':
          play([['surprised', 500]])
          sway(side, 1)
          return
        case 'stretch':
          play([
            ['yawn', 750],
            ['happy', 700],
          ])
          boing(0.35, 750)
          return
        case 'hum':
          play([['happy', 1900]])
          sway(side, 0.7)
          return
        case 'blow':
          play([
            ['breatheIn', 700],
            ['breatheOut', 650],
          ])
          momentTimers.current.push(
            setTimeout(() => {
              fx('blow', 1, side)
              sway(-side, 0.8)
            }, 720),
          )
      }
    },
    [boing, fx, play, sway],
  )
  useFidgets(
    active && layered && !reduceMotion && mood !== 'soft' && mood !== 'sleepy',
    () => Date.now() < Math.max(busyUntil.current, starBoingUntil.current),
    fidget,
  )

  // Pulling the list down lifts the scene: it looks startled, and laughs when let go.
  const onPull = useCallback(
    (pulled: boolean) => {
      if (!activeRef.current || Date.now() < starBoingUntil.current) return
      if (pulled) play([['surprised', 60_000]])
      else {
        play([['giggle', 1200]])
        boing(0.8, 0, touchDown)
      }
    },
    [boing, play, touchDown],
  )
  const reacts = layered && !reduceMotion
  useAnimatedReaction(
    () => reacts && !!dragging?.value && !!scrollY && scrollY.value < -PULL_PT,
    (pulled, before) => {
      if (before !== null && pulled !== before) runOnJS(onPull)(pulled)
    },
    [dragging, reacts, scrollY, onPull],
  )

  const sceneStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * breath.value }, { scale: 1 + 0.012 * breath.value }],
  }))

  const cloudStyle = useAnimatedStyle(() => {
    const s = breathing.value * 2 - 1
    const q = Math.max(0, squash.value)
    const h = Math.max(0, hop.value)
    return {
      transform: [
        { translateY: -lift.value },
        { scaleX: Math.min(CLOUD_REACH.widen, (1 - BREATH_AMOUNT * s) * (1 + SQUASH_WIDEN * q)) },
        {
          scaleY: Math.min(
            CLOUD_REACH.stretch,
            (1 + BREATH_AMOUNT * s) * (1 - SQUASH_FLATTEN * q) * (1 + HOP_STRETCH * h),
          ),
        },
      ],
    }
  })

  // The shadow stays on the rock: it thins and narrows a little as the cloud
  // lifts. Kept small, so its rock-only mask stays on the rock's edge.
  const shadowStyle = useAnimatedStyle(() => {
    const up = Math.min(1, lift.value / FLOAT_PT)
    return {
      opacity: 1 - 0.45 * up,
      transform: [{ scaleX: 1 - 0.08 * up + 0.03 * Math.max(0, squash.value) }],
    }
  })

  const parallax = useAnimatedStyle(() => {
    const y = scrollY ? scrollY.value : 0
    if (y < 0) {
      // Pulled down: grow from the bottom edge so the cloud stays seated.
      const grow = 1 + -y / (height * 1.6)
      return { transform: [{ translateY: y * 0.5 }, { scale: grow }], opacity: 1 }
    }
    return {
      transform: [{ translateY: y * 0.38 }],
      opacity: interpolate(y, [0, height * 1.1], [1, 0.35], Extrapolation.CLAMP),
    }
  })
  // Stars sit deeper than the cloud and fade out early: behind the glass cards
  // they would read as stray dots on the text.
  const starlight = light === 'day' ? 0.75 : 1
  const starDepth = useAnimatedStyle(() => {
    const y = scrollY ? scrollY.value : 0
    return {
      transform: [{ translateY: y * 0.6 }],
      opacity: interpolate(y, [0, height * 0.45], [starlight, 0], Extrapolation.CLAMP),
    }
  })

  const fxBox = {
    position: 'absolute' as const,
    left: place.left * width,
    top: place.top * height,
    width: cloudWidth,
    height: (place.contactY - place.top) * height,
  }

  // The sky draws only so many; the label tells the true number.
  const days = counts?.closedDays ?? stars.filter((s) => s.kind === 'day').length
  const cravings = counts?.cravingsBeaten ?? stars.filter((s) => s.kind === 'craving').length
  const total = days + cravings
  const label =
    total === 0
      ? 'Your cloud, resting calmly. Close a day or beat a craving to add a star.'
      : `Your cloud under ${total} ${total === 1 ? 'star' : 'stars'}: ${days} closed ${days === 1 ? 'day' : 'days'}, ${cravings} ${cravings === 1 ? 'craving' : 'cravings'} beaten.`

  return (
    <Animated.View
      ref={root}
      style={[{ width, height }, parallax]}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      {art.kind === 'layers' ? (
        <>
          {softSides ? (
            <SoftSides
              source={backdrop}
              width={width}
              height={height}
            />
          ) : (
            <Image
              source={backdrop}
              style={[StyleSheet.absoluteFill, { width, height }]}
              resizeMode="cover"
            />
          )}
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, contactOrigin, shadowStyle]}
          >
            <Image
              source={art.shadow}
              style={{ width, height }}
              resizeMode="cover"
            />
          </Animated.View>
          <View style={[fxBox, { pointerEvents: 'none' }]}>{behind}</View>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, contactOrigin, cloudStyle]}
          >
            <CloudBody
              source={interim ? CLOUD_BODIES[light] : art.body}
              width={width}
              soft={soft}
              still={reduceMotion}
              glow={glow}
            >
              <CloudFace
                mood={moment ?? mood}
                still={reduceMotion}
                blinks={active}
                glances
                look={look}
              />
            </CloudBody>
          </Animated.View>
          <View style={[fxBox, { pointerEvents: 'none' }]}>{front}</View>
          {/* Decorative: the wobble adds nothing to read, so the hero stays one
              image to VoiceOver, with its label. */}
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPressIn={onCloudTouch}
            onPress={onCloudTap}
            onLongPress={pet.start}
            onPressOut={pet.stop}
            delayLongPress={350}
            style={{
              position: 'absolute',
              left: art.cloud.left * width,
              top: art.cloud.top * height,
              width: (art.cloud.right - art.cloud.left) * width,
              height: (art.cloud.contactY - art.cloud.top) * height,
            }}
          />
        </>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, sceneStyle]}>
          <Image
            source={art.picture}
            style={{ width, height }}
            resizeMode="cover"
          />
        </Animated.View>
      )}
      <Animated.View
        style={[StyleSheet.absoluteFill, starDepth]}
        pointerEvents="none"
      >
        {/* By day only the newest are bright enough to see. */}
        {stars.map((s) =>
          s.far ? (
            light === 'day' ? null : (
              <Speck
                key={`${s.key}-far`}
                spec={s}
                width={width}
                height={height}
              />
            )
          ) : (
            <Star
              key={s.key}
              spec={s}
              width={width}
              height={height}
              still={reduceMotion}
              arriving={arriving.includes(s.key)}
              haptic={arriving[0] === s.key}
            />
          ),
        )}
      </Animated.View>
    </Animated.View>
  )
}

/** An older star: a still speck, far away. */
function Speck({ spec, width, height }: { spec: StarSpec; width: number; height: number }) {
  const dot = spec.kind === 'craving' ? 3 : 2.5
  return (
    <View
      style={[
        styles.star,
        {
          left: (spec.x / 100) * width - dot / 2,
          top: (spec.y / 100) * height - dot / 2,
          width: dot,
          height: dot,
          borderRadius: dot,
          backgroundColor: STAR_LOOK[spec.kind].fill,
          opacity: 0.55,
        },
      ]}
    />
  )
}

/** How much of the width fades at each side, in a hero narrower than the screen. */
const SIDE_FADE = 0.16

/** The scene with its left and right faded out, so it has no edge on any sky. */
function SoftSides({
  source,
  width,
  height,
}: {
  source: ImageSourcePropType
  width: number
  height: number
}) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width={width}
      height={height}
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient
          id="sides"
          x1="0"
          y1="0"
          x2="1"
          y2="0"
        >
          <Stop
            offset={0}
            stopColor="#FFFFFF"
            stopOpacity={0}
          />
          <Stop
            offset={SIDE_FADE}
            stopColor="#FFFFFF"
          />
          <Stop
            offset={1 - SIDE_FADE}
            stopColor="#FFFFFF"
          />
          <Stop
            offset={1}
            stopColor="#FFFFFF"
            stopOpacity={0}
          />
        </LinearGradient>
        <Mask id="soft">
          <Rect
            width={width}
            height={height}
            fill="url(#sides)"
          />
        </Mask>
      </Defs>
      <SvgImage
        href={source}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid slice"
        mask="url(#soft)"
      />
    </Svg>
  )
}

const Star = memo(function Star({
  spec,
  width,
  height,
  still,
  arriving,
  haptic,
}: {
  spec: StarSpec
  width: number
  height: number
  still: boolean
  arriving: boolean
  haptic: boolean
}) {
  const bright = spec.kind === 'craving'
  const glow = useSharedValue(1)
  // 0 = at the cloud, 1 = in place. Stars already in the sky start in place.
  const flight = useSharedValue(arriving ? 0 : 1)
  // A short swell as it lands, so the arrival reads as a moment.
  const pop = useSharedValue(1)
  const x = (spec.x / 100) * width
  const y = (spec.y / 100) * height
  const fromX = (LAUNCH.x / 100) * width - x
  const fromY = (LAUNCH.y / 100) * height - y

  useEffect(() => {
    if (!arriving) return
    // Reduce Motion: the star appears in place, still with the haptic.
    flight.value = still
      ? 1
      : withDelay(
          ARRIVE_DELAY_MS,
          withTiming(1, { duration: ARRIVE_MS, easing: Easing.out(Easing.cubic) }),
        )
    if (!still) {
      pop.value = withDelay(
        ARRIVE_DELAY_MS + ARRIVE_MS,
        withSequence(
          withTiming(1.6, { duration: POP_MS * 0.35, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: POP_MS * 0.65, easing: Easing.inOut(Easing.quad) }),
        ),
      )
    }
    if (!haptic) return
    const timer = setTimeout(
      () =>
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
      still ? 0 : ARRIVE_DELAY_MS + ARRIVE_MS,
    )
    return () => clearTimeout(timer)
  }, [arriving, flight, haptic, pop, still])

  useEffect(() => {
    if (still) return
    // A slow, shallow twinkle, offset per star so the sky never pulses in
    // unison; it never dims far enough to look like a painted dot.
    glow.value = withDelay(
      (spec.index * 733 + (bright ? 400 : 0)) % 2600,
      withRepeat(
        withSequence(withTiming(0.82, { duration: 1800 }), withTiming(1, { duration: 1400 })),
        -1,
      ),
    )
  }, [bright, glow, spec.index, still])

  const style = useAnimatedStyle(() => {
    const t = flight.value
    // A short arc: up and over from the cloud, settling into place.
    // Low enough that the highest stars never fly up behind the headline.
    const lift = Math.sin(Math.PI * t) * height * 0.12
    return {
      opacity: t < 1 ? Math.min(1, t * 3) : glow.value,
      transform: [
        { translateX: fromX * (1 - t) },
        { translateY: fromY * (1 - t) - lift },
        { scale: (t < 1 ? 0.4 + t * 1.6 - Math.max(0, t - 0.6) * 2.5 : 1) * pop.value },
        { rotate: `${(1 - t) * 180}deg` },
      ],
    }
  })

  // The box is HALO x the star, so the soft glow drawn around it has room.
  const box = spec.size * HALO
  const look = STAR_LOOK[spec.kind]
  const gradientId = `halo-${spec.key}`
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.star, { left: x - box / 2, top: y - box / 2, width: box, height: box }, style]}
    >
      <Svg
        width={box}
        height={box}
        viewBox={`0 0 ${24 * HALO} ${24 * HALO}`}
      >
        <Defs>
          <RadialGradient
            id={gradientId}
            cx="50%"
            cy="50%"
            r="50%"
          >
            <Stop
              offset="0"
              stopColor={look.glow}
              stopOpacity={bright ? 0.42 : 0.32}
            />
            <Stop
              offset="0.45"
              stopColor={look.glow}
              stopOpacity={bright ? 0.16 : 0.12}
            />
            <Stop
              offset="1"
              stopColor={look.glow}
              stopOpacity={0}
            />
          </RadialGradient>
        </Defs>
        <Circle
          cx={12 * HALO}
          cy={12 * HALO}
          r={12 * HALO}
          fill={`url(#${gradientId})`}
        />
        <Path
          d={SPARKLE_PATH}
          fill={look.fill}
          transform={`translate(${12 * (HALO - 1)} ${12 * (HALO - 1)})`}
        />
      </Svg>
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  star: { position: 'absolute' },
})
