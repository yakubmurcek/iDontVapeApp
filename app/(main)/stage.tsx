/**
 * One timeline stage, full text and source, in a native iOS form sheet that
 * fits its content (opened from the Today stage card and the Progress
 * timeline). Params: `id` of the stage.
 */
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { SourceLink } from '@/components/today/StageCard'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { TIMELINE, formatStageTime } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { MS_PER_HOUR } from '@/utils/quit'
import { Redirect, useLocalSearchParams } from 'expo-router'
import React, { useEffect, useRef } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

export default function StageSheetScreen() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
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
        <View style={styles.head}>
          <View style={[styles.pill, reached ? styles.pillReached : styles.pillAhead]}>
            <Text style={[styles.pillText, { color: reached ? colors.success : colors.pink }]}>
              {label}
            </Text>
          </View>
          <StageCloud reached={reached} />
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

/** Happy with you about a stage you have reached; curious about one ahead. */
function StageCloud({ reached }: { reached: boolean }) {
  const cloud = useRef<CloudBuddyHandle>(null)
  useEffect(() => {
    if (!reached) return
    const t = setTimeout(() => cloud.current?.cheer('proud'), 900)
    return () => clearTimeout(t)
  }, [reached])
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <CloudBuddy
        ref={cloud}
        size={96}
        mood={reached ? 'proud' : 'calm'}
      />
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    scroll: { flexGrow: 0 },
    body: { paddingHorizontal: 24, paddingTop: 40, paddingBottom: 40 },
    pill: {
      flexShrink: 1,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    pillReached: { backgroundColor: 'rgba(60, 210, 150, 0.2)' },
    pillAhead: { backgroundColor: 'rgba(255, 140, 190, 0.2)' },
    pillText: { ...Rounded, fontSize: 13, fontWeight: '800' },
    title: { ...Rounded, color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 14 },
    text: { color: colors.textMuted, fontSize: 17, lineHeight: 26, marginTop: 10 },
  })
