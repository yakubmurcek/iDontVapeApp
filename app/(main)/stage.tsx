/**
 * One timeline stage, full text and source, in a native iOS form sheet that
 * fits its content (opened from the Today stage card and the Progress
 * timeline). Params: `id` of the stage.
 */
import { SourceLink } from '@/components/today/StageCard'
import { Colors, Night, Rounded } from '@/constants/Colors'
import { TIMELINE, formatStageTime } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { MS_PER_HOUR } from '@/utils/quit'
import { Redirect, useLocalSearchParams } from 'expo-router'
import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

export default function StageSheetScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const quit = useQuit()
  const stage = TIMELINE.find((s) => s.id === id)
  if (!stage) return <Redirect href="/(main)" />

  const reached = stage.hours <= quit.currentRunMs / MS_PER_HOUR
  const label = reached
    ? stage.kind === 'body'
      ? 'Now in your body'
      : 'Now in your head'
    : `Coming up at ${formatStageTime(stage.hours)}`

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.body}
      showsVerticalScrollIndicator={false}
    >
      <Animated.View entering={FadeInDown.duration(380).delay(80)}>
        <View style={[styles.pill, reached ? styles.pillReached : styles.pillAhead]}>
          <Text style={[styles.pillText, { color: reached ? Colors.success : Night.pink }]}>
            {label}
          </Text>
        </View>
        <Text
          style={styles.title}
          accessibilityRole="header"
        >
          {stage.title}
        </Text>
        <Text style={styles.text}>{stage.body}</Text>
        <SourceLink stage={stage} />
      </Animated.View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 40 },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  pillReached: { backgroundColor: 'rgba(142, 240, 200, 0.14)' },
  pillAhead: { backgroundColor: 'rgba(255, 179, 209, 0.14)' },
  pillText: { ...Rounded, fontSize: 13, fontWeight: '800' },
  title: { ...Rounded, color: Colors.text, fontSize: 28, fontWeight: '900', marginTop: 14 },
  text: { color: Colors.textMuted, fontSize: 17, lineHeight: 26, marginTop: 10 },
})
