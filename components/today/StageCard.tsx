import { Card } from '@/components/ui/Card'
import { Colors, Night, Rounded } from '@/constants/Colors'
import { formatStageTime, type TimelineStage } from '@/constants/timeline'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import * as WebBrowser from 'expo-web-browser'
import { ExternalLink, X } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

interface StageCardProps {
  stage: TimelineStage | undefined
  /** false = the stage is still ahead. */
  reached: boolean
  style?: StyleProp<ViewStyle>
  /** Two lines of text and "Read more"; the full text opens in a sheet. */
  compact?: boolean
}

/** One timeline stage with its source, tappable to read the source. */
export function StageCard({ stage, reached, style, compact = false }: StageCardProps) {
  const [open, setOpen] = useState(false)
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
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${stage.title}`}
        accessibilityHint="Opens the full text and its source"
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <Card
          label={label}
          style={style}
        >
          <Text style={[styles.title, Rounded]}>{stage.title}</Text>
          <Text
            style={styles.body}
            numberOfLines={2}
          >
            {stage.body}
          </Text>
          <Text style={[styles.more, Rounded]}>Read more</Text>
        </Card>
      </Pressable>
      <StageSheet
        stage={stage}
        label={label}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

/** The full text of a stage and its source, in a card that rises from the bottom. */
export function StageSheet({
  stage,
  label,
  visible,
  onClose,
}: {
  stage: TimelineStage
  label: string
  visible: boolean
  onClose: () => void
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={styles.sheet}>
          <View style={styles.sheetTop}>
            <Text style={styles.sheetLabel}>{label}</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={10}
              style={styles.close}
            >
              <X
                size={20}
                color={Night.textMuted}
              />
            </Pressable>
          </View>
          <ScrollView
            style={styles.sheetScroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.sheetTitle, Rounded]}>{stage.title}</Text>
            <Text style={styles.sheetBody}>{stage.body}</Text>
            <SourceLink stage={stage} />
          </ScrollView>
        </View>
      </View>
    </Modal>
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
  more: { color: Night.lilac, fontSize: 15, fontWeight: '700', marginTop: 10 },
  pressed: { opacity: 0.8 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(5, 8, 28, 0.6)' },
  sheet: {
    backgroundColor: Night.sky,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: Night.glassBorder,
    padding: 24,
    paddingBottom: 44,
    maxHeight: '85%',
  },
  sheetScroll: { flexGrow: 0 },
  sheetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetLabel: {
    color: Night.textFaint,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Night.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { color: Night.text, fontSize: 26, fontWeight: '800', marginTop: 16 },
  sheetBody: { color: Night.textMuted, fontSize: 17, lineHeight: 26, marginTop: 12 },
})
