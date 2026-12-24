/**
 * A picture to tap: a glossy coloured ball with an icon, a short word under
 * it. Picking one makes it hop and get a tick, and the others step back.
 * Used where a list of word pills would be a lot to read (a craving, a slip).
 */
import { PressableScale } from '@/components/ui/PressableScale'
import { Colors, Night, Rounded } from '@/constants/Colors'
import type { Art } from '@/constants/cravingArt'
import { LinearGradient } from 'expo-linear-gradient'
import { Check } from 'lucide-react-native'
import React, { createContext, useContext, useEffect, useRef } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

/** The ball alone. */
export function Orb({ art: { Icon, color }, size = 56 }: { art: Art; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}>
      {/* Light from the top left, shade at the bottom: a ball, not a flat disc. */}
      <LinearGradient
        colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)', 'rgba(40,36,110,0.38)']}
        locations={[0, 0.48, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.75, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
      />
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Icon
          size={size * 0.46}
          color={Night.onLilac}
          strokeWidth={2.3}
        />
      </View>
    </View>
  )
}

interface OrbTileProps {
  art: Art
  label: string
  selected: boolean
  /** Another tile in the group is picked: this one steps back. */
  dimmed?: boolean
  /** A small tag on the ball, e.g. "Your plan". */
  tag?: string
  onPress: () => void
}

const Columns = createContext(4)

/** Goes into an `OrbGrid`, which sets how many fit in a row. */
export function OrbTile({ art, label, selected, dimmed = false, tag, onPress }: OrbTileProps) {
  const columns = useContext(Columns)
  const reduceMotion = useReducedMotion()
  const hop = useSharedValue(0)
  const back = useSharedValue(dimmed ? 1 : 0)
  const was = useRef(selected)
  useEffect(() => {
    if (selected && !was.current && !reduceMotion) {
      hop.value = withSequence(
        withSpring(-9, { damping: 8, stiffness: 600, mass: 0.4 }),
        withSpring(0, { damping: 7, stiffness: 260 }),
      )
    }
    was.current = selected
  }, [selected, reduceMotion, hop])
  useEffect(() => {
    back.value = withTiming(dimmed ? 1 : 0, { duration: 220 })
  }, [dimmed, back])
  const ball = useAnimatedStyle(() => ({
    opacity: 1 - 0.35 * back.value,
    transform: [{ translateY: hop.value }, { scale: 1 - 0.08 * back.value }],
  }))

  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.9}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={tag ? `${label}, ${tag}` : label}
      style={[styles.tile, { width: `${100 / columns}%` }]}
    >
      <Animated.View style={ball}>
        <View style={[styles.halo, selected && { borderColor: art.color }]}>
          <Orb
            art={art}
            size={columns > 4 ? 50 : 54}
          />
        </View>
        {selected ? (
          <Animated.View
            entering={reduceMotion ? FadeIn : ZoomIn.springify().damping(11).stiffness(260)}
            style={styles.tick}
          >
            <Check
              size={12}
              color={Night.onLilac}
              strokeWidth={4}
            />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Text
        style={[styles.label, selected && styles.labelOn]}
        maxFontSizeMultiplier={1.4}
      >
        {art.short ?? label}
      </Text>
      {tag ? (
        <Text
          style={[styles.tag, { color: art.color }]}
          maxFontSizeMultiplier={1.3}
        >
          {tag}
        </Text>
      ) : null}
    </PressableScale>
  )
}

export function OrbGrid({
  children,
  label,
  columns = 4,
}: {
  children: React.ReactNode
  label: string
  columns?: 4 | 5
}) {
  // Larger text needs wider tiles, or words break in the middle.
  const { fontScale } = useWindowDimensions()
  return (
    <View
      style={styles.grid}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <Columns.Provider
        value={fontScale > 1.1 ? Math.min(columns, fontScale > 1.2 ? 3 : 4) : columns}
      >
        {children}
      </Columns.Provider>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 10 },
  tile: { alignItems: 'center', paddingHorizontal: 2 },
  halo: { padding: 3, borderRadius: 40, borderWidth: 2, borderColor: 'transparent' },
  tick: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...Rounded,
    color: Colors.textMuted,
    fontSize: 12.5,
    lineHeight: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 5,
  },
  // Colour only: a heavier weight is wider and could wrap the word on selection.
  labelOn: { color: Colors.text },
  tag: { ...Rounded, fontSize: 11, fontWeight: '800', textAlign: 'center', marginTop: 2 },
})
