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
import { Gem, GemFill, gemShadow } from '@/components/ui/Gem'
import { Glass } from '@/components/ui/Glass'
import { WeekStrip } from '@/components/today/WeekStrip'
import { PressableScale } from '@/components/ui/PressableScale'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { stepForDay, type DailyStep } from '@/constants/steps'
import { useLogsStore, type VapingLog, TACTIC_ACTION } from '@/store/logsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { checkInsThisWeek } from '@/utils/checkins'
import { todayCardLabel, type TodayCardState } from '@/utils/dailyLoop'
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
  /** They stopped before installing: no programme day number. */
  headStart: boolean
  /** The paywall gate is locked: every control is off. */
  disabled: boolean
  style?: StyleProp<ViewStyle>
  /** Runs after "I'm in" is saved (the cloud cheers). */
  onCommit?: () => void
}

export function TodayCard({
  state,
  logs,
  now,
  headStart,
  disabled,
  style,
  onCommit,
}: TodayCardProps) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const saveCommit = useLogsStore((s) => s.saveCommit)
  const label = todayCardLabel(state, headStart)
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
    router.navigate('/(main)/checkin')
  }

  return (
    <View style={[styles.card, style]}>
      <Glass radius={28} />
      <Animated.View
        key={state.kind}
        entering={FadeIn.duration(420)}
      >
        {state.kind === 'commit' ? (
          <>
            <Text style={styles.label}>{label}</Text>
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
              <GemFill
                color={colors.dark ? 'lilac' : 'violet'}
                radius={26}
              />
              <View
                style={[
                  StyleSheet.absoluteFill,
                  styles.round,
                  gemShadow(colors.dark ? 'lilac' : 'violet', 40),
                ]}
              />
              <View>
                <Flag
                  size={20}
                  color={colors.onLilac}
                  strokeWidth={2.4}
                />
              </View>
              <Text style={styles.primaryText}>I&apos;m in</Text>
            </PressableScale>
          </>
        ) : null}

        {state.kind === 'step' ? (
          <>
            <View style={styles.headRow}>
              <Gem
                color={colors.dark ? 'lilac' : 'violet'}
                size={22}
              >
                <Check
                  size={13}
                  color={colors.onLilac}
                  strokeWidth={3.2}
                />
              </Gem>
              <Text style={styles.label}>{label}</Text>
            </View>
            {state.step ? (
              <StepBody step={state.step} />
            ) : (
              // The two things left to do are the two buttons on screen.
              <Text
                style={styles.title}
                accessibilityRole="header"
              >
                You&apos;re in for today.
              </Text>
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
              <Glass
                radius={24}
                kind="inset"
              />
              <View>
                <Moon
                  size={18}
                  color={colors.lilac}
                  strokeWidth={2.4}
                />
              </View>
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
              <Gem
                color="mint"
                size={22}
              >
                <Check
                  size={13}
                  color={colors.onAccent}
                  strokeWidth={3.2}
                />
              </Gem>
              <Text style={styles.label}>{label}</Text>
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
  const colors = useColors()
  const styles = useStyles(makeStyles)
  // Read aloud as it is shown: a full title can say "your first day" to someone weeks in.
  const source = `Source: ${step.sourceName.split(/[(:]/)[0].trim()}`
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
        accessibilityLabel={source}
        hitSlop={6}
        style={styles.source}
      >
        <ExternalLink
          size={13}
          color={colors.textFaint}
        />
        <Text
          style={styles.sourceText}
          numberOfLines={1}
        >
          {source}
        </Text>
      </Pressable>
    </>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      borderRadius: 28,
      padding: 20,
    },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: {
      ...Rounded,
      color: colors.textFaint,
      fontSize: 14,
      fontWeight: '700',
    },
    title: { ...Rounded, color: colors.text, fontSize: 21, fontWeight: '800', marginTop: 8 },
    text: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 6 },
    plan: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 10 },
    planStrong: { color: colors.success, fontWeight: '700' },
    source: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    sourceText: { color: colors.textFaint, fontSize: 13, flex: 1 },
    round: { borderRadius: 26 },
    primary: {
      marginTop: 16,
      minHeight: 52,
      borderRadius: Radius.pill,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    primaryText: { ...Rounded, color: colors.onLilac, fontSize: 18, fontWeight: '900' },
    secondary: {
      marginTop: 16,
      minHeight: 48,
      borderRadius: Radius.pill,
      backgroundColor: colors.accentDim,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    secondaryText: { ...Rounded, color: colors.lilac, fontSize: 17, fontWeight: '800' },
  })
