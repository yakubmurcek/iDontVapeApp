/**
 * What helps to hear during a craving, one line at a time instead of three
 * blocks of text: it fades to the next one by itself, or on a tap (which also
 * stops it moving on). The box is as high as its longest line, so nothing
 * below it jumps. With VoiceOver on it waits for the tap.
 */
import { Colors, Night } from '@/constants/Colors'
import { useScreenReader } from '@/hooks/useScreenReader'
import React, { useEffect, useState } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated'

const NEXT_MS = 9000

export interface CalmLine {
  id: string
  text: string
  /** Small line above, e.g. "You said". */
  label?: string
  /** Under the text; tappable on its own (a source link). */
  extra?: React.ReactNode
}

function Line({
  line,
  shown,
  onHeight,
}: {
  line: CalmLine
  shown: boolean
  onHeight: (h: number) => void
}) {
  const fade = useAnimatedStyle(() => ({
    opacity: withTiming(shown ? 1 : 0, { duration: 450 }),
  }))
  return (
    <Animated.View
      style={[styles.line, fade]}
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!shown}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      {/* Touches fall through the words to the "next" button behind them. */}
      <View
        pointerEvents="none"
        style={styles.words}
      >
        {line.label ? <Text style={styles.label}>{line.label}</Text> : null}
        <Text style={styles.text}>{line.text}</Text>
      </View>
      {line.extra}
    </Animated.View>
  )
}

export function CalmLines({
  lines,
  pin,
}: {
  lines: CalmLine[]
  /** Jump to this line and stay there (the countdown is over). */
  pin?: string
}) {
  const reading = useScreenReader()
  const [at, setAt] = useState(0)
  const [auto, setAuto] = useState(true)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const index = at % lines.length

  const pinned = lines.findIndex((l) => l.id === pin)
  useEffect(() => {
    if (pinned < 0) return
    setAt(pinned)
    setAuto(false)
  }, [pinned])
  useEffect(() => {
    if (reading || !auto || lines.length < 2) return
    const t = setTimeout(() => setAt((i) => i + 1), NEXT_MS)
    return () => clearTimeout(t)
  }, [auto, at, lines.length, reading])

  return (
    <View>
      <View style={{ height: Math.max(44, ...lines.map((l) => heights[l.id] ?? 0)) }}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            setAuto(false)
            setAt((i) => i + 1)
            const next = lines[(index + 1) % lines.length]
            if (reading) AccessibilityInfo.announceForAccessibility(next.text)
          }}
          accessibilityRole="button"
          accessibilityLabel="Next thought"
        />
        {lines.map((l, i) => (
          <Line
            key={l.id}
            line={l}
            shown={i === index}
            onHeight={(h) => setHeights((was) => (was[l.id] === h ? was : { ...was, [l.id]: h }))}
          />
        ))}
      </View>
      <View style={styles.dots}>
        {lines.map((l, i) => (
          <View
            key={l.id}
            style={[styles.dot, i === index && styles.dotOn]}
          />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  line: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  words: { alignItems: 'center' },
  label: { color: Night.pink, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  text: {
    color: Colors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.borderStrong },
  dotOn: { width: 18, backgroundColor: Night.pink },
})
