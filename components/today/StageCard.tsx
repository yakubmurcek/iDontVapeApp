import { Card } from '@/components/ui/Card'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { formatStageTime, type TimelineStage } from '@/constants/timeline'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import * as WebBrowser from 'expo-web-browser'
import { PressableScale } from '@/components/ui/PressableScale'
import { useRouter } from 'expo-router'
import { ExternalLink } from 'lucide-react-native'
import React from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

interface StageCardProps {
  stage: TimelineStage | undefined
  /** false = the stage is still ahead. */
  reached: boolean
  style?: StyleProp<ViewStyle>
  /** The title only; a tap opens the full text and source in a sheet. */
  compact?: boolean
  /** Compact only: the stage after this one, as "Next in 8 days: …". */
  next?: { stage: TimelineStage; in: string; /** 0..1 of the way there. */ progress: number }
}

/**
 * One timeline stage with its source. Compact: the title, then the next stage
 * ("Next in 8 days: Sleep usually settles") or "Read more"; a tap opens the
 * full text in the native stage sheet (app/(main)/stage.tsx). On Today this
 * one card holds both "now" and "next" (the old separate "Next up" bar was a
 * clock in costume, PLAYBOOK_APPLIED §3).
 */
export function StageCard({ stage, reached, style, compact = false, next }: StageCardProps) {
  const styles = useStyles(makeStyles)
  const router = useRouter()
  if (!stage) return null
  const label = reached
    ? stage.kind === 'body'
      ? 'Now in your body'
      : 'Now in your head'
    : `Coming up at ${formatStageTime(stage.hours)}`

  if (!compact) {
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

  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/(main)/stage', params: { id: stage.id } })}
      haptic="selection"
      scaleTo={0.97}
      glow={28}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${stage.title}.${next ? ` Next in ${next.in}: ${next.stage.title}.` : ''}`}
      accessibilityHint="Opens the full text and its source"
    >
      <Card
        label={label}
        style={style}
      >
        {/* The full text and its source open on a tap. */}
        <Text style={[styles.title, Rounded]}>{stage.title}</Text>
        {next ? (
          <View style={styles.nextBlock}>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${Math.min(100, Math.max(4, next.progress * 100))}%` },
                ]}
              />
            </View>
            <View style={styles.next}>
              <Text style={[styles.nextWhen, Rounded]}>Next in {next.in}</Text>
              <Text
                style={[styles.nextTitle, Rounded]}
                numberOfLines={1}
              >
                {next.stage.title}
              </Text>
            </View>
          </View>
        ) : (
          <Text style={[styles.more, Rounded]}>Read more</Text>
        )}
      </Card>
    </PressableScale>
  )
}

/** A tappable source line; takes a timeline stage or any item with a source. */
export function SourceLink({
  stage,
  kind = 'stage',
  lines = 1,
  short = false,
}: {
  stage: Pick<TimelineStage, 'id' | 'sourceName' | 'sourceUrl'>
  /** Which list the source belongs to, so analytics can tell them apart. */
  kind?: 'stage' | 'help'
  lines?: number
  /** Only who says it ("HSE"); the link and the spoken name stay the same. */
  short?: boolean
}) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      onPress={() => {
        if (kind === 'help') track(ANALYTICS_EVENTS.helpSourceOpened, { item: stage.id })
        else track(ANALYTICS_EVENTS.citationOpened, { stage_id: stage.id })
        void WebBrowser.openBrowserAsync(stage.sourceUrl).catch(() => {})
      }}
      accessibilityRole="link"
      accessibilityLabel={`Source: ${stage.sourceName}`}
      style={styles.source}
      hitSlop={6}
    >
      <ExternalLink
        size={13}
        color={colors.textFaint}
      />
      <Text
        style={styles.sourceText}
        numberOfLines={lines}
      >
        {short ? `Source: ${stage.sourceName.split(/[ :]/)[0]}` : stage.sourceName}
      </Text>
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    title: { color: colors.text, fontSize: 19, fontWeight: '800' },
    body: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 },
    source: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
    sourceText: { color: colors.textFaint, fontSize: 13, flexShrink: 1 },
    more: { color: colors.accent, fontSize: 15, fontWeight: '800', marginTop: 10 },
    nextBlock: { marginTop: 14, gap: 12 },
    track: {
      height: 8,
      borderRadius: Radius.pill,
      backgroundColor: colors.track,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: Radius.pill, backgroundColor: colors.fillPink },
    next: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    nextWhen: {
      color: colors.pink,
      fontSize: 13,
      fontWeight: '800',
      backgroundColor: 'rgba(255, 140, 190, 0.2)',
      borderRadius: Radius.pill,
      overflow: 'hidden',
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    nextTitle: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1 },
  })
