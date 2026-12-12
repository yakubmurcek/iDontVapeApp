/**
 * The last onboarding step (docs/PLAYBOOK_APPLIED.md §2, item 1):
 *
 * 1. "Commit to today": one tap, so the first completed action happens on day
 *    0 (F15: a commitment step lifts return).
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
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Colors, Night, Radius, Rounded } from '@/constants/Colors'
import { type CravingTrigger, useLogsStore } from '@/store/logsStore'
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
import { MS_PER_DAY, localDateKey } from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { BellRing, Flag, Gift, Moon, type LucideIcon } from 'lucide-react-native'
import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'

export default function Commit() {
  const router = useRouter()
  const riskWindow = useOnboardingStore((s) => s.riskWindow)
  const reminderTime = useSettingsStore((s) => s.dailyReminderTime) || DEFAULT_REMINDER_TIME
  const [phase, setPhase] = useState<'commit' | 'remind'>('commit')
  const [committed, setCommitted] = useState(false)
  const [busy, setBusy] = useState(false)

  const evening = parseTimeString(reminderTime)
  const nudgeMin = riskWindow ? Math.max(riskWindow.start * 60 - 30, 6 * 60) : null

  const commit = () => {
    setCommitted(true)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    setPhase('remind')
  }

  /** Save the profile and the commitment, then go to Today. */
  const finish = async (wantsReminders: boolean) => {
    if (busy) return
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
      lastVapeAt: new Date(Date.now() - draft.lastVapeDaysAgo * MS_PER_DAY),
      weeklySpend: draft.weeklySpend ?? 0,
      currency: draft.currency ?? deviceCurrency(),
      motivation: draft.motivation,
      triggers: draft.triggers,
      // Only plans for triggers still picked (one can be un-picked after).
      plans: Object.fromEntries(
        Object.entries(draft.plans).filter(([t]) => draft.triggers.includes(t as CravingTrigger)),
      ),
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
        onSkip={() => setPhase('remind')}
      >
        <Animated.View
          entering={FadeInDown.duration(500)}
          style={styles.pledge}
          accessible
          accessibilityLabel="Today, I don't vape."
        >
          <Animated.View entering={ZoomIn.delay(150).springify().damping(12)}>
            <Flag
              size={34}
              color={Night.lilac}
              strokeWidth={2.2}
            />
          </Animated.View>
          <Text style={styles.pledgeText}>Today, I don&apos;t vape.</Text>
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
    >
      <View style={styles.list}>
        <Row
          icon={Moon}
          when={`Evenings around ${formatClock(evening.hour, evening.minute)}`}
          what="Close the day: two taps, and a star for your sky."
        />
        {riskWindow && nudgeMin !== null ? (
          <Row
            icon={BellRing}
            when={`Around ${formatClock(Math.floor(nudgeMin / 60), nudgeMin % 60)}, before your ${riskWindow.label.toLowerCase()}`}
            what="A heads-up with one thing to try."
          />
        ) : null}
        <Row
          icon={Gift}
          when="Once, before your free days end"
          what="So nothing about the price comes as a surprise."
        />
      </View>
      <Text style={styles.cap}>Never more than two a day.</Text>
    </StepScreen>
  )
}

function Row({ icon: Icon, when, what }: { icon: LucideIcon; when: string; what: string }) {
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${when}. ${what}`}
    >
      <View style={styles.icon}>
        <Icon
          size={20}
          color={Night.lilac}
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pledge: {
    alignItems: 'center',
    gap: 16,
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pledgeText: {
    ...Rounded,
    color: Colors.text,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  list: { gap: 12 },
  row: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    padding: 16,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  when: { ...Rounded, color: Colors.text, fontSize: 16, fontWeight: '800' },
  what: { color: Colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 2 },
  cap: { color: Colors.textFaint, fontSize: 14, textAlign: 'center', marginTop: 18 },
})
