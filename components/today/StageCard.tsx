import { Card } from '@/components/ui/Card'
import { Colors } from '@/constants/Colors'
import { formatStageTime, type TimelineStage } from '@/constants/timeline'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import * as WebBrowser from 'expo-web-browser'
import { ExternalLink } from 'lucide-react-native'
import React from 'react'
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native'

interface StageCardProps {
  stage: TimelineStage | undefined
  /** false = the stage is still ahead. */
  reached: boolean
  style?: StyleProp<ViewStyle>
}

/** One timeline stage with its source, tappable to read the source. */
export function StageCard({ stage, reached, style }: StageCardProps) {
  if (!stage) return null
  const label = reached
    ? stage.kind === 'body'
      ? 'Now in your body'
      : 'Now in your head'
    : `Coming up at ${formatStageTime(stage.hours)}`

  return (
    <Card
      label={label}
      style={style}
    >
      <Text style={styles.title}>{stage.title}</Text>
      <Text style={styles.body}>{stage.body}</Text>
      <SourceLink stage={stage} />
    </Card>
  )
}

export function SourceLink({ stage }: { stage: TimelineStage }) {
  return (
    <Pressable
      onPress={() => {
        track(ANALYTICS_EVENTS.citationOpened, { stage_id: stage.id })
        void WebBrowser.openBrowserAsync(stage.sourceUrl).catch(() => {})
      }}
      accessibilityRole="link"
      accessibilityLabel={`Source: ${stage.sourceName}`}
      style={styles.source}
      hitSlop={6}
    >
      <ExternalLink
        size={13}
        color={Colors.textFaint}
      />
      <Text
        style={styles.sourceText}
        numberOfLines={1}
      >
        {stage.sourceName}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  title: { color: Colors.text, fontSize: 19, fontWeight: '600' },
  body: { color: Colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  sourceText: { color: Colors.textFaint, fontSize: 13, flex: 1 },
})
