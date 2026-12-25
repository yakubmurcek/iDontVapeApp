/**
 * The cloud peeking over the top of a card: it rises from behind the card's
 * edge as the sheet opens, wiggles hello, and stays there glancing about. Put
 * it right above a card (no gap) so the card's edge hides its lower half.
 * Tapped, it ducks behind the card and pops back up.
 * A short line on the left says what it thinks.
 *
 * Reduce Motion: it is simply there, no rise and no wiggle.
 */
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import React, { useCallback, useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { CloudBuddy, type CloudBuddyHandle } from './CloudBuddy'
import type { CloudMood } from './faceShapes'

const SIZE = 118
/** How much of the cloud shows above the edge, in points. */
const SHOWN = 58
const RISE_DELAY_MS = 380
/** Room above the cloud for a hop and what flies off it. The sheet clips above. */
const HEADROOM = 24
const SIDE = 16
/** One small overshoot: it must never leave the card and show its underside. */
const UP = { stiffness: 140, damping: 13, mass: 1 }

export function CloudPeek({ mood = 'calm', line }: { mood?: CloudMood; line: string }) {
  const styles = useStyles(makeStyles)
  const still = useReducedMotion()
  const cloud = useRef<CloudBuddyHandle>(null)
  const rise = useSharedValue(still ? 1 : 0)

  useEffect(() => {
    if (still) return
    rise.value = withDelay(RISE_DELAY_MS, withSpring(1, UP))
    const t = setTimeout(() => cloud.current?.wiggle('happy'), RISE_DELAY_MS + 450)
    return () => clearTimeout(t)
  }, [rise, still])

  const duck = useCallback(() => {
    if (still) return
    rise.value = withSequence(
      withTiming(0.12, { duration: 170 }),
      withDelay(240, withSpring(1, UP)),
    )
  }, [rise, still])

  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * SHOWN }] }))

  return (
    <View style={styles.row}>
      <Text style={styles.line}>{line}</Text>
      <View style={styles.window}>
        <Animated.View style={up}>
          <CloudBuddy
            ref={cloud}
            size={SIZE}
            mood={mood}
            float={false}
            dropsIn={false}
            snug
            onPress={duck}
          />
        </Animated.View>
      </View>
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
    line: {
      ...Rounded,
      flex: 1,
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
      lineHeight: 23,
      paddingBottom: 14,
    },
    // Clips the cloud at the card's top edge, so it reads as behind the card.
    window: {
      width: SIZE + 2 * SIDE,
      height: SHOWN + HEADROOM,
      marginTop: -HEADROOM,
      marginLeft: -SIDE,
      // Clear of the card's rounded corner: the cloud stands behind a straight edge.
      marginRight: 30 - SIDE,
      paddingTop: HEADROOM,
      paddingHorizontal: SIDE,
      overflow: 'hidden',
    },
  })
