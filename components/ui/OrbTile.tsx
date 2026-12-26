/**
 * A picture to tap: a frosted disc with a solid icon and a short word under
 * it. All discs share one material, and only the picked one lights up, so the
 * eye goes to the choice and not to ten colours at once. Used where a list of
 * word pills would be a lot to read (a craving, a slip).
 */
import { GemFill } from '@/components/ui/Gem'
import { GlassSheen } from '@/components/ui/GlassSheen'
import { glassRim } from '@/components/ui/Glass'
import { PressableScale } from '@/components/ui/PressableScale'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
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
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const box = size * 0.5 * (art.zoom ?? 1)
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2 }]}>
      {on ? (
        <GemFill
          color="pink"
          radius={size / 2}
        />
      ) : null}
      <GlassSheen
        radius={size / 2}
        dark={colors.dark}
      />
      <Svg
        style={styles.glyph}
        width={box}
        height={box}
        viewBox="0 0 24 24"
      >
        <Path
          d={GLYPHS[art.glyph]}
          fill={on ? colors.onAccent : colors.accent}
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

/** Side padding of the screens it sits on; the strip runs to the screen's edge. */
const EDGE = 20
const TileWidth = createContext(80)

/** Goes into an `OrbStrip`, which sets its width. */
export function OrbTile({ art, label, selected, tag, onPress }: OrbTileProps) {
  const styles = useStyles(makeStyles)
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
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, selected }}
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
  const styles = useStyles(makeStyles)
  const { width, fontScale } = useWindowDimensions()
  // Larger text needs wider tiles, or words break in the middle.
  const shown = fontScale > 1.2 ? 3.4 : 4.5
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Beside a text field, the first tap picks instead of closing the keyboard.
      keyboardShouldPersistTaps="handled"
      style={styles.strip}
      contentContainerStyle={styles.stripBody}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      <TileWidth.Provider value={(width - EDGE) / shown}>{children}</TileWidth.Provider>
    </ScrollView>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    glyph: { position: 'absolute' },
    disc: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.dark ? 'rgba(200,212,255,0.12)' : 'rgba(255,255,255,0.42)',
      ...glassRim(colors.dark),
    },
    strip: { marginHorizontal: -EDGE, flexGrow: 0 },
    // Top room for the hop of a picked tile.
    stripBody: { paddingHorizontal: EDGE - 8, paddingTop: 10 },
    tile: { alignItems: 'center', paddingHorizontal: 4 },
    label: {
      ...Rounded,
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 16,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 7,
    },
    // Colour only: a heavier weight is wider and could wrap the word on selection.
    labelOn: { color: colors.text },
    tag: {
      ...Rounded,
      color: colors.pink,
      fontSize: 11,
      fontWeight: '800',
      textAlign: 'center',
      marginTop: 2,
    },
  })
