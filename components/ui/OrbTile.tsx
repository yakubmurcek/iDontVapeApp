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
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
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
  /** Leave out for a tile that opens something instead of being picked. */
  selected?: boolean
  /** A small tag on the ball, e.g. "Your plan". */
  tag?: string
  /** What opens, read out by VoiceOver. */
  hint?: string
  onPress: () => void
}

/** Side padding of the screens it sits on; the strip runs to the screen's edge. */
const EDGE = 20
const TileWidth = createContext(80)

/** Goes into an `OrbStrip`, which sets its width. */
export function OrbTile({ art, label, selected, tag, hint, onPress }: OrbTileProps) {
  const width = useContext(TileWidth)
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
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={selected === undefined ? undefined : { checked: selected, selected }}
      accessibilityHint={hint}
      accessibilityLabel={tag ? `${label}, ${tag}` : label}
      style={[styles.tile, { width }]}
    >
      <Animated.View style={ball}>
        <Orb
          art={art}
          size={60}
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

/** One row to swipe; the last tile peeks in from the edge to show there is more. */
export function OrbStrip({ children, label }: { children: React.ReactNode; label: string }) {
  const { width, fontScale } = useWindowDimensions()
  // Larger text needs wider tiles, or words break in the middle.
  const shown = fontScale > 1.2 ? 3.4 : 4.5
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.stripBody}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <TileWidth.Provider value={(width - EDGE) / shown}>{children}</TileWidth.Provider>
    </ScrollView>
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
  strip: { marginHorizontal: -EDGE, flexGrow: 0 },
  // Top room for the hop of a picked tile.
  stripBody: { paddingHorizontal: EDGE - 8, paddingTop: 10 },
  tile: { alignItems: 'center', paddingHorizontal: 4 },
  label: {
    ...Rounded,
    color: Colors.textMuted,
    fontSize: 13,
    lineHeight: 16,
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
