/**
 * The last onboarding step (docs/PLAYBOOK_APPLIED.md §2, item 1):
 *
 * 1. "Commit to today": one tap, so the first completed action happens on day
 *    0 (F15: a commitment step lifts return). The pledge carries the if-then
 *    plans they just made ("When stress hits, I'll take a walk"), so "I'm in"
 *    commits to what they will do, not only to a slogan (docs/psychology.md).
 *    The cloud cheers and sparks fly before the reminder ask: the first
 *    session ends on a moment, not a form.
 * 2. Then the reminder ask, with the schedule already filled in from their
 *    answers: the evening close, the heads-up before their craving window
 *    (one step to try; their reason never goes on the lock screen),
 *    and one note before the free days end (F11: ask right after the first
 *    success; F25: no surprise at the wall).
 *
 * This reverses REMAKE_PLAN §7 ("ask after the first check-in"): a user who
 * never checked in got no reminders at all. The original worry (non-payers'
 * reminders landing on the wall) is handled in the plan itself: nothing is
 * scheduled past the free window without a subscription
 * (utils/notificationPlan.ts `pushDeadline`). "Not now" leaves the first
 * check-in's ask as the fallback.
 *
 * This step owns finishing onboarding: completing it sends the user to Today
 * (app/onboarding/_layout.tsx redirects anyone already onboarded).
 */
import { rise } from '@/components/ui/rise'
import { Glass } from '@/components/ui/Glass'
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Burst } from '@/components/ui/Burst'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { useLogsStore } from '@/store/logsStore'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { DEFAULT_REMINDER_TIME, useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { formatClock } from '@/utils/format'
import { syncFreeWindowAnchor } from '@/utils/freeWindowAnchor'
import { deviceCurrency } from '@/utils/locale'
import { parseTimeString } from '@/utils/notificationPlan'
import { requestPermissions } from '@/utils/notifications'
import { syncNotifications } from '@/utils/notificationSync'
import { onboardingPlanTriggers, onboardingPlans, planSentence } from '@/utils/plans'
import { lastVapeAt } from '@/utils/calendar'
import { freeHoursLeft, localDateKey } from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import { useNavigation, useRouter } from 'expo-router'
import { BellRing, Gift, Moon, type LucideIcon } from 'lucide-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { useReducedMotion } from 'react-native-reanimated'

/** How long the cheer plays before the reminder ask (the hop and the sparks). */
const CHEER_MS = 1400
/** Reduce Motion: no hop or sparks, only the face, so a shorter beat. */
const CHEER_STILL_MS = 900

export default function Commit() {
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const riskWindow = useOnboardingStore((s) => s.riskWindow)
  const reminderTime = useSettingsStore((s) => s.dailyReminderTime) || DEFAULT_REMINDER_TIME
  const [phase, setPhase] = useState<'commit' | 'remind'>('commit')
  const [committed, setCommitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const finishing = useRef(false)
  // Set up before on this iPhone with the free days (nearly) gone: no such note will come.
  const firstOnboardedAt = useSettingsStore((s) => s.firstOnboardedAt)
  const noteToCome = !firstOnboardedAt || freeHoursLeft(firstOnboardedAt) > 24
  const triggers = useOnboardingStore((s) => s.triggers)
  const plans = useOnboardingStore((s) => s.plans)
  const still = useReducedMotion()
  const cloud = useRef<CloudBuddyHandle>(null)
  const remindCloud = useRef<CloudBuddyHandle>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navigation = useNavigation()
  // Once they're in there is no way back, not even a swipe: the cheer's
  // timer would flip a screen that is already sliding away.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !committed })
  }, [navigation, committed])
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const evening = parseTimeString(reminderTime)
  const nudgeMin = riskWindow ? Math.max(riskWindow.start * 60 - 30, 6 * 60) : null

  // The plans they made on the triggers step, as that screen shows them.
  const planLines = onboardingPlanTriggers(triggers).flatMap((t) => {
    const tactic = plans[t]
    return tactic ? [planSentence(t, tactic)] : []
  })

  const commit = () => {
    if (committed) return
    setCommitted(true)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    cloud.current?.cheer('excited')
    timer.current = setTimeout(() => setPhase('remind'), still ? CHEER_STILL_MS : CHEER_MS)
  }

  // The cloud beside the reminder ask says hello, glad they're in.
  useEffect(() => {
    if (phase !== 'remind' || !committed) return
    const t = setTimeout(() => remindCloud.current?.wiggle('happy'), 300)
    return () => clearTimeout(t)
  }, [phase, committed])

  /** Save the profile and the commitment, then go to Today. */
  const finish = async (wantsReminders: boolean) => {
    // A ref: a second run would save the emptied answers over the real ones.
    if (finishing.current) return
    finishing.current = true
    setBusy(true)
    // Ask before saving: finishing onboarding redirects away from this stack.
    let granted = false
    if (wantsReminders) {
      try {
        granted = await requestPermissions()
      } catch (err) {
        if (__DEV__) console.warn('[onboarding] permission request threw:', err)
      }
    }

    const draft = useOnboardingStore.getState()
    useUserStore.getState().completeOnboarding({
      lastVapeAt: lastVapeAt(draft, new Date()),
      weeklySpend: draft.weeklySpend ?? 0,
      currency: draft.currency ?? deviceCurrency(),
      motivation: draft.motivation,
      triggers: draft.triggers,
      // Only the plans the triggers screen still shows (and the pledge read out).
      plans: onboardingPlans(draft.triggers, draft.plans),
      riskWindow: draft.riskWindow,
    })
    if (committed) {
      useLogsStore.getState().saveCommit(localDateKey(new Date()))
      track(ANALYTICS_EVENTS.commitMade, { source: 'onboarding', day: 1 })
    }

    const settings = useSettingsStore.getState()
    if (wantsReminders) {
      // Asked and answered (either way): Settings is the way back from here.
      settings.markNotificationsAsked()
      if (granted) {
        settings.setNotificationsEnabled(true)
        track(ANALYTICS_EVENTS.notificationsEnabled, { source: 'onboarding' })
      }
    }
    // Writes a first start to the Keychain, so a reinstall cannot restart it.
    // The plan follows: the profile exists now, so it has a run to schedule
    // from, and the anchor may move the free window's end (it never rejects).
    void syncFreeWindowAnchor().then(() => syncNotifications())
    useOnboardingHandoffStore.getState().markJustCompletedOnboarding()
    draft.reset()
    router.replace('/(main)')
  }

  if (phase === 'commit') {
    return (
      <StepScreen
        step="commit"
        title="Commit to today"
        subtitle="Not forever. Just today. Tomorrow you get a new step and a fresh day."
        continueLabel="I'm in"
        onContinue={commit}
        continueDisabled={committed}
        onSkip={() => setPhase('remind')}
        skipHidden={committed}
        hideBack={committed}
        hideCloud
      >
        <Animated.View
          entering={rise()}
          style={styles.pledge}
          accessible
          accessibilityLabel={["Today, I don't vape.", ...planLines].join(' ')}
        >
          <Glass radius={Radius.lg} />
          <View style={styles.cheer}>
            {committed ? (
              <Burst
                distance={130}
                delay={120}
              />
            ) : null}
            <CloudBuddy
              ref={cloud}
              size={CLOUD_SIZE}
              mood={committed ? 'proud' : 'calm'}
            />
          </View>
          <Text style={styles.pledgeText}>Today, I don&apos;t vape.</Text>
          {planLines.length > 0 ? (
            <View style={styles.plans}>
              {planLines.map((line) => (
                <Text
                  key={line}
                  style={styles.planLine}
                >
                  {line}
                </Text>
              ))}
            </View>
          ) : null}
        </Animated.View>
      </StepScreen>
    )
  }

  return (
    <StepScreen
      step="commit"
      analyticsStep="reminders"
      title={committed ? 'Want a nudge tonight?' : 'Want a nudge from us?'}
      subtitle="Set up from your answers. Change it any time in Settings."
      continueLabel="Turn on reminders"
      onContinue={() => void finish(true)}
      skipLabel="Not now"
      onSkip={() => void finish(false)}
      continueDisabled={busy}
      hideBack
      cloudRef={remindCloud}
      cloudMood={committed ? 'happy' : 'calm'}
    >
      {/* Keyed: unkeyed, React would reuse the pledge's view and skip the fade-in. */}
      <Animated.View
        key="remind"
        entering={rise()}
        style={styles.list}
      >
        <Row
          icon={Moon}
          when={`Evenings around ${formatClock(evening.hour, evening.minute)}`}
          what="Close the day: two taps, and a star for your sky."
        />
        {riskWindow && nudgeMin !== null ? (
          <Row
            icon={BellRing}
            when={`Around ${formatClock(Math.floor(nudgeMin / 60), nudgeMin % 60)}, ${nudgeMin < riskWindow.start * 60 ? 'before' : 'early in'} your ${riskWindow.label.toLowerCase()}`}
            what="A heads-up with one thing to try."
          />
        ) : null}
        {noteToCome ? (
          <Row
            icon={Gift}
            when="Once, before your free days end"
            what="So nothing about the price comes as a surprise."
          />
        ) : null}
      </Animated.View>
      <Text style={styles.cap}>Never more than two a day.</Text>
    </StepScreen>
  )
}

function Row({ icon: Icon, when, what }: { icon: LucideIcon; when: string; what: string }) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${when}. ${what}`}
    >
      <Glass radius={Radius.md} />
      <View style={styles.icon}>
        <Icon
          size={20}
          color={colors.lilac}
          strokeWidth={2.2}
        />
      </View>
      <View style={styles.flex}>
        <Text style={styles.when}>{when}</Text>
        <Text style={styles.what}>{what}</Text>
      </View>
    </View>
  )
}

/** The cloud in the pledge card, in points. */
const CLOUD_SIZE = 164

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pledge: {
      alignItems: 'center',
      gap: 16,
      paddingTop: 28,
      paddingBottom: 32,
      paddingHorizontal: 20,
      borderRadius: Radius.lg,
    },
    cheer: { alignItems: 'center', justifyContent: 'center' },
    pledgeText: {
      ...Rounded,
      color: colors.text,
      fontSize: 28,
      fontWeight: '900',
      textAlign: 'center',
    },
    plans: { gap: 8, alignSelf: 'stretch' },
    planLine: {
      ...Rounded,
      color: colors.textMuted,
      fontSize: 17,
      fontWeight: '700',
      lineHeight: 23,
      textAlign: 'center',
    },
    list: { gap: 12 },
    row: {
      flexDirection: 'row',
      gap: 14,
      alignItems: 'center',
      padding: 16,
      borderRadius: Radius.md,
    },
    icon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.accentDim,
      alignItems: 'center',
      justifyContent: 'center',
    },
    when: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '800' },
    what: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 2 },
    cap: { color: colors.textFaint, fontSize: 14, textAlign: 'center', marginTop: 18 },
  })
