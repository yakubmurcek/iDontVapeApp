/**
 * The cloud peeking over the top of a card: it rises from behind the card's
 * edge as the sheet opens, wiggles hello, and stays there glancing about. Put
 * it right above a card (no gap) so the card's edge hides its lower half.
 * A short line on the left says what it thinks.
 *
 * Reduce Motion: it is simply there, no rise and no wiggle.
 */
import { Colors, Rounded } from '@/constants/Colors'
import React, { useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated'

import { CloudBuddy, type CloudBuddyHandle } from './CloudBuddy'
import type { CloudMood } from './faceShapes'

const SIZE = 118
/** How much of the cloud shows above the edge, in points. */
const SHOWN = 58
const RISE_DELAY_MS = 380

export function CloudPeek({ mood = 'calm', line }: { mood?: CloudMood; line: string }) {
  const still = useReducedMotion()
  const cloud = useRef<CloudBuddyHandle>(null)
  const rise = useSharedValue(still ? 1 : 0)

  useEffect(() => {
    if (still) return
    rise.value = withDelay(RISE_DELAY_MS, withSpring(1, { stiffness: 140, damping: 11 }))
    const t = setTimeout(() => cloud.current?.wiggle('happy'), RISE_DELAY_MS + 450)
    return () => clearTimeout(t)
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
          />
        </Animated.View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  line: {
    ...Rounded,
    flex: 1,
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
    paddingBottom: 14,
  },
  // Clips the cloud at the card's top edge, so it reads as behind the card.
  window: { width: SIZE, height: SHOWN, overflow: 'hidden', marginRight: 6 },
})
