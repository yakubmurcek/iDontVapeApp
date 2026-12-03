/**
 * The daily act on Today (docs/PLAYBOOK_APPLIED.md §2): commit to today, read
 * today's step, close the day in the evening. Three states, decided by
 * `todayCardState` (utils/dailyLoop.ts):
 *
 * - commit: "Today, I don't vape." [I'm in]  (one tap, a log entry)
 * - step:   today's sourced step, their plan if they made one, [Close the day]
 * - closed: "Day closed. See you tomorrow." and the next stage
 *
 * The week strip at the bottom is the last seven closed days.
 *
 * Paywall gate: Today is the one screen a locked user sits on, under the
 * blur. The card writes to the store or routes to `(main)` screens only, and
 * `disabled` (the gate's lock) turns every control off, so nothing here can
 * route around the wall.
 */
import { WeekStrip } from '@/components/today/WeekStrip'
import { PressableScale } from '@/components/ui/PressableScale'
import { Night, Radius, Rounded } from '@/constants/Colors'
import { stepForDay, type DailyStep } from '@/constants/steps'
import { useLogsStore, type VapingLog, TACTIC_ACTION } from '@/store/logsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { checkInsThisWeek } from '@/utils/checkins'
import type { TodayCardState } from '@/utils/dailyLoop'
import { localDateKey } from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Check, ExternalLink, Flag, Moon } from 'lucide-react-native'
import React from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

interface TodayCardProps {
  state: TodayCardState
  logs: VapingLog[]
  now: Date
  /** The paywall gate is locked: every control is off. */
  disabled: boolean
  style?: StyleProp<ViewStyle>
  /** Runs after "I'm in" is saved (the cloud cheers). */
  onCommit?: () => void
}

export function TodayCard({ state, logs, now, disabled, style, onCommit }: TodayCardProps) {
  const router = useRouter()
  const saveCommit = useLogsStore((s) => s.saveCommit)
  const dayLabel = state.day ? `Day ${state.day}` : 'Today'
  // The closed state looks ahead to tomorrow's step; the next timeline stage
  // already sits on the stage card below, so it is not repeated here.
  const tomorrow = state.day ? stepForDay(state.day + 1) : undefined
  const tomorrowLine = tomorrow ? `Tomorrow's step: ${tomorrow.title.toLowerCase()}.` : null

  const commit = () => {
    if (disabled) return
    saveCommit(localDateKey(now))
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    track(ANALYTICS_EVENTS.commitMade, { source: 'today', day: state.day ?? null })
    onCommit?.()
  }

  const closeDay = () => {
    if (disabled) return
    router.push('/(main)/checkin')
  }

  return (
    <View style={[styles.card, style]}>
      <Animated.View
        key={state.kind}
        entering={FadeIn.duration(420)}
      >
        {state.kind === 'commit' ? (
          <>
            <Text style={styles.label}>{dayLabel}</Text>
            <Text
              style={styles.title}
              accessibilityRole="header"
            >
              Today, I don&apos;t vape.
            </Text>
            <Text style={styles.text}>
              {state.step ? "One tap to commit. Then today's step." : 'One tap to commit to today.'}
            </Text>
            <PressableScale
              onPress={commit}
              disabled={disabled}
              haptic="medium"
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel="I'm in. Today, I don't vape"
              accessibilityState={{ disabled }}
              style={styles.primary}
            >
              <Flag
                size={20}
                color={Night.onLilac}
                strokeWidth={2.4}
              />
              <Text style={styles.primaryText}>I&apos;m in</Text>
            </PressableScale>
          </>
        ) : null}

        {state.kind === 'step' ? (
          <>
            <View style={styles.headRow}>
              <View style={styles.badge}>
                <Check
                  size={13}
                  color={Night.onLilac}
                  strokeWidth={3.2}
                />
              </View>
              <Text style={styles.label}>
                {state.step ? `${dayLabel} · today's step` : `${dayLabel} · you're in`}
              </Text>
            </View>
            {state.step ? (
              <StepBody step={state.step} />
            ) : (
              <>
                <Text
                  style={styles.title}
                  accessibilityRole="header"
                >
                  You&apos;re in for today.
                </Text>
                <Text style={styles.text}>
                  If a craving hits, tap I&apos;m craving. Close the day tonight.
                </Text>
              </>
            )}
            {state.plan ? (
              <Text style={styles.plan}>
                Your plan for the next craving:{' '}
                <Text style={styles.planStrong}>{TACTIC_ACTION[state.plan]}</Text>
              </Text>
            ) : null}
            <PressableScale
              onPress={closeDay}
              disabled={disabled}
              haptic="selection"
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel="Close the day"
              accessibilityHint="Two questions about today. Adds a star to your sky."
              accessibilityState={{ disabled }}
              style={styles.secondary}
            >
              <Moon
                size={18}
                color={Night.lilac}
                strokeWidth={2.4}
              />
              <Text style={styles.secondaryText}>Close the day</Text>
            </PressableScale>
          </>
        ) : null}

        {state.kind === 'closed' ? (
          <PressableScale
            onPress={closeDay}
            disabled={disabled}
            haptic="selection"
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={`Day closed. See you tomorrow.${tomorrowLine ? ` ${tomorrowLine}` : ''}`}
            accessibilityHint="Edit today's check-in"
            accessibilityState={{ disabled }}
          >
            <View style={styles.headRow}>
              <View style={[styles.badge, styles.badgeDone]}>
                <Check
                  size={13}
                  color={Night.onLilac}
                  strokeWidth={3.2}
                />
              </View>
              <Text style={styles.label}>{dayLabel} · closed</Text>
            </View>
            <Text style={styles.title}>Day closed. See you tomorrow.</Text>
            {tomorrowLine ? <Text style={styles.text}>{tomorrowLine}</Text> : null}
          </PressableScale>
        ) : null}
      </Animated.View>

      <View
        accessible
        accessibilityLabel={`Closed ${checkInsThisWeek(logs, now)} of the last 7 days`}
      >
        <WeekStrip
          logs={logs}
          now={now}
        />
      </View>
    </View>
  )
}

function StepBody({ step }: { step: DailyStep }) {
  return (
    <>
      <Text
        style={styles.title}
        accessibilityRole="header"
      >
        {step.title}
      </Text>
      <Text style={styles.text}>{step.body}</Text>
      <Pressable
        onPress={() => {
          track(ANALYTICS_EVENTS.citationOpened, { step_id: step.id })
          void WebBrowser.openBrowserAsync(step.sourceUrl).catch(() => {})
        }}
        accessibilityRole="link"
        accessibilityLabel={`Source: ${step.sourceName}`}
        hitSlop={6}
        style={styles.source}
      >
        <ExternalLink
          size={13}
          color={Night.textFaint}
        />
        <Text
          style={styles.sourceText}
          numberOfLines={1}
        >
          {step.sourceName}
        </Text>
      </Pressable>
    </>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: 28,
    padding: 18,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Night.lilac,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: { backgroundColor: Night.mint },
  label: {
    ...Rounded,
    color: Night.textFaint,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: { ...Rounded, color: Night.text, fontSize: 21, fontWeight: '800', marginTop: 8 },
  text: { color: Night.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 },
  plan: { color: Night.textMuted, fontSize: 15, lineHeight: 22, marginTop: 10 },
  planStrong: { color: Night.mint, fontWeight: '700' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  sourceText: { color: Night.textFaint, fontSize: 13, flex: 1 },
  primary: {
    marginTop: 16,
    minHeight: 52,
    borderRadius: Radius.pill,
    backgroundColor: Night.lilac,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: { ...Rounded, color: Night.onLilac, fontSize: 18, fontWeight: '900' },
  secondary: {
    marginTop: 16,
    minHeight: 48,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(220, 217, 255, 0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryText: { ...Rounded, color: Night.lilac, fontSize: 17, fontWeight: '800' },
})
