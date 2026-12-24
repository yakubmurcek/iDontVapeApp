/**
 * The craving as a sea: high, pink waves when it starts, low mint ones as the
 * countdown runs out. It shows what "Ride the urge" says (it rises and falls,
 * and you stay on top). A picture of the countdown, not a claim about how
 * strong a craving is at any minute.
 *
 * Only transforms move (three drawn waves sliding sideways), so it costs no
 * redraw per frame. Reduce Motion: the sea stands still and still calms.
 */
import { Night } from '@/constants/Colors'
import { mixHex, seaCalm } from '@/utils/sos'
import React, { useEffect } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

/** Wave colours at the start, halfway and at the end: pink, lilac, mint. */
const BACK = ['#6A55B0', '#4F5CB0', '#35709A'] as const
const MIDDLE = ['#E58DB9', '#9B93EE', '#6FD6B8'] as const

/** Height of a drawn wave: its crest line sits in the middle. */
const WAVE_H = 56

/** One wave line, `width` plus one length long, closed at the bottom. */
function wavePath(width: number, length: number): string {
  const mid = WAVE_H / 2
  let d = `M0 ${mid}`
  for (let x = 0; x < width + length; x += length) {
    d += ` C${x + length * 0.18} 4 ${x + length * 0.32} 4 ${x + length / 2} ${mid}`
    d += ` S${x + length * 0.82} ${WAVE_H - 4} ${x + length} ${mid}`
  }
  return `${d} V${WAVE_H} H0 Z`
}

interface LayerProps {
  calm: SharedValue<number>
  top: number
  length: number
  ms: number
  reverse?: boolean
  color: string
}

function Layer({ calm, top, length, ms, reverse = false, color }: LayerProps) {
  const { width } = useWindowDimensions()
  const still = useReducedMotion()
  const slide = useSharedValue(0)
  useEffect(() => {
    if (still) return
    slide.value = 0
    slide.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1)
    return () => cancelAnimation(slide)
  }, [slide, still, ms])
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateX: -length * (reverse ? 1 - slide.value : slide.value) },
      { scaleY: 1 - 0.72 * calm.value },
    ],
  }))
  // A calmer wave shrinks towards its foot: lift the layer so the water level stays put.
  const level = useAnimatedStyle(() => ({
    transform: [{ translateY: -0.72 * calm.value * (WAVE_H / 2) }],
  }))
  const span = width + length * 2
  return (
    <Animated.View style={[styles.layer, { top }, level]}>
      <Animated.View style={[styles.wave, move]}>
        <Svg
          width={span}
          height={WAVE_H}
        >
          <Path
            d={wavePath(width, length)}
            fill={color}
          />
        </Svg>
      </Animated.View>
      <View style={[styles.water, { backgroundColor: color }]} />
    </Animated.View>
  )
}

/** `back` goes behind the cloud, `front` in front of it. */
export function CravingSea({ progress, part }: { progress: number; part: 'back' | 'front' }) {
  const calm = useSharedValue(seaCalm(progress))
  useEffect(() => {
    calm.value = withTiming(seaCalm(progress), { duration: 1000 })
  }, [calm, progress])
  return (
    <View
      pointerEvents="none"
      style={styles.sea}
    >
      {part === 'back' ? (
        <>
          <Layer
            calm={calm}
            top={0}
            length={250}
            ms={9000}
            color={mixHex(BACK, seaCalm(progress))}
          />
          <Layer
            calm={calm}
            top={20}
            length={310}
            ms={7000}
            reverse
            color={mixHex(MIDDLE, seaCalm(progress))}
          />
        </>
      ) : (
        <Layer
          calm={calm}
          top={38}
          length={280}
          ms={5600}
          color={Night.deep}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  sea: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, right: 0, bottom: -WAVE_H / 2 },
  wave: { height: WAVE_H, transformOrigin: 'bottom' },
  water: { flex: 1, marginTop: -1 },
})
