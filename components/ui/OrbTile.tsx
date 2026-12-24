/**
 * A picture to tap: a frosted disc with a solid icon and a short word under
 * it. All discs share one material, and only the picked one lights up, so the
 * eye goes to the choice and not to ten colours at once. Used where a list of
 * word pills would be a lot to read (a craving, a slip).
 */
import { PressableScale } from '@/components/ui/PressableScale'
import { Colors, Night, Rounded } from '@/constants/Colors'
import type { Art } from '@/constants/cravingArt'
import { GLYPHS } from '@/constants/glyphs'
import React, { createContext, useContext, useEffect, useRef } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

/** The disc alone: frosted glass like every card, filled when picked. */
export function Orb({ art, size = 56, on = false }: { art: Art; size?: number; on?: boolean }) {
  const box = size * 0.5 * (art.zoom ?? 1)
  return (
    <View
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2 },
        on && styles.discOn,
      ]}
    >
      <Svg
        width={box}
        height={box}
        viewBox="0 0 24 24"
      >
        <Path
          d={GLYPHS[art.glyph]}
          fill={on ? Colors.onAccent : Colors.accent}
        />
      </Svg>
    </View>
  )
}

interface OrbTileProps {
  art: Art
  label: string
  selected: boolean
  /** A small tag on the ball, e.g. "Your plan". */
  tag?: string
  onPress: () => void
}

const Columns = createContext(4)

/** Goes into an `OrbGrid`, which sets how many fit in a row. */
export function OrbTile({ art, label, selected, tag, onPress }: OrbTileProps) {
  const columns = useContext(Columns)
  const reduceMotion = useReducedMotion()
  const hop = useSharedValue(0)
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
  const ball = useAnimatedStyle(() => ({
    transform: [{ translateY: hop.value }],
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
        <Orb
          art={art}
          size={columns > 4 ? 54 : 58}
          on={selected}
        />
      </Animated.View>
      <Text
        style={[styles.label, selected && styles.labelOn]}
        maxFontSizeMultiplier={1.4}
      >
        {art.short ?? label}
      </Text>
      {tag ? (
        <Text
          style={styles.tag}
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
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accentDim,
  },
  // The pink of the waves above.
  discOn: { backgroundColor: Night.pink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 10 },
  tile: { alignItems: 'center', paddingHorizontal: 2 },
  label: {
    ...Rounded,
    color: Colors.textMuted,
    fontSize: 12.5,
    lineHeight: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 7,
  },
  // Colour only: a heavier weight is wider and could wrap the word on selection.
  labelOn: { color: Colors.text },
  tag: {
    ...Rounded,
    color: Night.pink,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
})
