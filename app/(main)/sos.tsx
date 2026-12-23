/**
 * "I'm craving": paced breathing over a real 15 minute countdown, the user's
 * own reason, what set it off (which brings up their plan for it), something
 * to try, then "I made it" or "I slipped". Closing the sheet keeps the
 * countdown running (store/sosStore.ts); Today leads back to it.
 *
 * Why 15 minutes: a single craving usually passes in 3 to 5 (HSE, see
 * constants/timeline.ts `cravingsComeAndGo`); 15 gives a margin and a goal.
 * The 15 is our choice, never a claim about cravings (PLAYBOOK_APPLIED §7),
 * and the "within minutes" line shows its source, written for people
 * quitting nicotine.
 *
 * "Ride the urge" teaches noticing the craving rather than only waiting it
 * out (F13: the acceptance approach in iCanQuit beat avoidance-based advice).
 */
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { Breather } from '@/components/sos/Breather'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Colors, Night, Rounded, TABULAR } from '@/constants/Colors'
import { useNow } from '@/hooks/useQuit'
import {
  CRAVING_TRIGGERS,
  TACTICS,
  type CravingTrigger,
  type Tactic,
  useLogsStore,
} from '@/store/logsStore'
import { useSosStore } from '@/store/sosStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { lastWorkingTactic } from '@/utils/checkins'
import { syncNotifications } from '@/utils/notificationSync'
import { planSentence, tacticForTrigger } from '@/utils/plans'
import { SOS_MS, formatCountdown, sosRemainingMs, sosStart } from '@/utils/sos'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'
import { Burst } from '@/components/ui/Burst'
import { SourceLink } from '@/components/today/StageCard'
import { TIMELINE } from '@/constants/timeline'

/** HSE, "Individual cravings usually pass in 3 to 5 minutes" (constants/timeline.ts). */
const CRAVING_SOURCE = TIMELINE.find((s) => s.id === 'cravingsComeAndGo')

export default function Sos() {
  const router = useRouter()
  const motivation = useUserStore((s) => s.motivation)
  const userTriggers = useUserStore((s) => s.triggers)
  const plans = useUserStore((s) => s.plans)
  const logs = useLogsStore((s) => s.logs)
  const addLog = useLogsStore((s) => s.addLog)
  // Resumes a countdown that is still running; fixed while this sheet is open.
  const [{ startedAt, resumed }] = useState(() => {
    const running = useSosStore.getState().startedAt
    const start = running === null ? Date.now() : sosStart(running, Date.now())
    return { startedAt: start, resumed: start === running }
  })
  const endSos = useSosStore((s) => s.end)
  const now = useNow(1000)
  const [tactic, setTactic] = useState<Tactic | null>(null)
  // True while the selected tactic came from a plan, not from a tap: it follows the trigger.
  const tacticFromPlan = useRef(false)
  const [trigger, setTrigger] = useState<CravingTrigger | null>(null)
  /** Total beaten including this one, fixed at the moment of saving. */
  const [madeIt, setMadeIt] = useState<number | null>(null)
  const cloud = useRef<CloudBuddyHandle>(null)
  // The cloud cheers as the "made it" screen lands.
  useEffect(() => {
    if (madeIt === null) return
    const t = setTimeout(() => cloud.current?.cheer(), 250)
    return () => clearTimeout(t)
  }, [madeIt])

  const remaining = sosRemainingMs(startedAt, Math.max(now.getTime(), startedAt))
  const mm = Math.floor(remaining / 60000)
  const ss = Math.floor((remaining % 60000) / 1000)
  const finished = remaining === 0
  const worked = lastWorkingTactic(logs)
  const beaten = logs.filter((l) => l.entryType === 'cravingResisted').length

  // Put the user's own triggers first.
  const triggerOptions = [
    ...CRAVING_TRIGGERS.filter((t) => userTriggers.includes(t.id)),
    ...CRAVING_TRIGGERS.filter((t) => !userTriggers.includes(t.id)),
  ]

  useEffect(() => {
    useSosStore.getState().begin()
    track(ANALYTICS_EVENTS.sosOpened, { resumed })
  }, [resumed])

  useEffect(() => {
    if (finished)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }, [finished])

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(main)'))

  const handleMadeIt = () => {
    endSos()
    addLog('cravingResisted', { tactic: tactic ?? undefined, trigger: trigger ?? undefined })
    // A craving ends a calm streak: bring the daily heads-up back now.
    void syncNotifications()
    track(ANALYTICS_EVENTS.cravingResisted, {
      seconds: Math.round((Date.now() - startedAt) / 1000),
      // What helped and what set it off stay on the device (privacy policy, section 1).
      used_tactic: tactic !== null,
      has_trigger: trigger !== null,
    })
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    setMadeIt(beaten + 1)
  }

  if (madeIt !== null) {
    return (
      <SheetScreen
        title="You made it"
        footer={
          <Button
            title="Back to today"
            size="lg"
            onPress={close}
          />
        }
      >
        <View style={styles.made}>
          <CloudBuddy
            ref={cloud}
            size={190}
            mood="proud"
          />
          <View style={styles.madeNumber}>
            <Burst />
            <Animated.Text
              entering={ZoomIn.springify().damping(9).stiffness(160)}
              style={[styles.madeBig, TABULAR]}
            >
              {madeIt}
            </Animated.Text>
          </View>
          <Animated.Text
            entering={FadeIn.delay(350).duration(500)}
            style={styles.madeText}
          >
            {madeIt === 1
              ? 'craving beaten. The first one is the hardest.'
              : 'cravings beaten so far.'}
          </Animated.Text>
          {tactic ? (
            <Text style={styles.madeHint}>
              Saved &quot;{tactic}&quot;. Next time, it will be at the top.
            </Text>
          ) : null}
        </View>
      </SheetScreen>
    )
  }

  return (
    <SheetScreen
      title="Ride it out"
      footer={
        <>
          <Button
            title="I made it"
            size="lg"
            onPress={handleMadeIt}
          />
          <Button
            title="I slipped"
            variant="ghost"
            onPress={() => router.replace('/(main)/slip')}
          />
        </>
      }
    >
      <View style={styles.center}>
        <Breather progress={1 - remaining / SOS_MS} />
        <Text
          style={[styles.timer, TABULAR]}
          accessibilityLabel={
            finished ? 'Fifteen minutes done' : `${mm} minutes ${ss} seconds left`
          }
        >
          {finished ? 'Done' : formatCountdown(remaining)}
        </Text>
        <Text style={styles.timerText}>
          {finished
            ? 'Fifteen minutes. The urge has most likely passed.'
            : 'Most cravings pass within minutes. Stay with this for 15.'}
        </Text>
        {CRAVING_SOURCE ? (
          <View style={styles.source}>
            <SourceLink stage={CRAVING_SOURCE} />
          </View>
        ) : null}
      </View>

      {motivation ? (
        <Card label="You said">
          <Text style={styles.why}>&ldquo;{motivation.trim()}&rdquo;</Text>
        </Card>
      ) : null}

      <Text style={styles.q}>What set it off?</Text>
      <View style={styles.row}>
        {triggerOptions.map((t) => (
          <Chip
            key={t.id}
            kind="radio"
            label={t.label}
            selected={trigger === t.id}
            onPress={() => {
              const next = trigger === t.id ? null : t.id
              setTrigger(next)
              // Their plan for it becomes the thing to try, unless they tapped one
              // themselves. A plan-picked tactic follows the trigger, or clears.
              const picked = tacticForTrigger(
                tactic,
                tacticFromPlan.current,
                next ? plans[next] : undefined,
              )
              tacticFromPlan.current = picked.fromPlan
              setTactic(picked.tactic)
            }}
          />
        ))}
      </View>

      {trigger && plans[trigger] ? (
        <Animated.View entering={FadeIn.duration(250)}>
          <Card
            label="Your plan"
            style={styles.gap}
          >
            <Text style={styles.ride}>{planSentence(trigger, plans[trigger]!)}</Text>
          </Card>
        </Animated.View>
      ) : null}

      <Text style={styles.q}>
        {worked ? `Last time "${worked}" worked. Try something:` : 'Try something:'}
      </Text>
      <View style={styles.row}>
        {(worked ? [worked, ...TACTICS.filter((t) => t !== worked)] : TACTICS).map((t) => (
          <Chip
            key={t}
            kind="radio"
            label={t}
            selected={tactic === t}
            onPress={() => {
              tacticFromPlan.current = false
              setTactic(tactic === t ? null : t)
            }}
          />
        ))}
      </View>

      <Card
        label="Ride the urge"
        style={styles.rideCard}
      >
        <Text style={styles.ride}>
          Notice where you feel it. Let it rise and fall, like a wave. You don&apos;t have to act on
          it.
        </Text>
      </Card>

      <Pressable
        onPress={() => router.push('/(main)/help')}
        accessibilityRole="button"
        accessibilityHint="Opens Extra help"
        style={({ pressed }) => [styles.help, pressed && { opacity: 0.6 }]}
        hitSlop={8}
      >
        <Text style={styles.helpText}>More than an app can do: free support and medicine</Text>
      </Pressable>
    </SheetScreen>
  )
}

const styles = StyleSheet.create({
  why: { ...Rounded, color: Colors.text, fontSize: 19, lineHeight: 27, fontWeight: '700' },
  center: { alignItems: 'center', marginTop: 4, marginBottom: 24 },
  gap: { marginTop: 12 },
  rideCard: { marginTop: 28 },
  timer: { ...Rounded, color: Night.pink, fontSize: 32, fontWeight: '900', marginTop: 6 },
  timerText: {
    color: Colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 12,
  },
  source: { alignSelf: 'center', maxWidth: '90%' },
  ride: { color: Colors.text, fontSize: 16, lineHeight: 23 },
  q: {
    ...Rounded,
    color: Colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 28,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  help: { marginTop: 28, paddingVertical: 6 },
  helpText: { color: Colors.accent, fontSize: 15, fontWeight: '700' },
  made: { alignItems: 'center', paddingTop: 24 },
  madeNumber: { alignItems: 'center', justifyContent: 'center', minWidth: 160, minHeight: 110 },
  madeBig: { ...Rounded, color: Colors.success, fontSize: 80, fontWeight: '900' },
  madeText: {
    ...Rounded,
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  madeHint: { color: Colors.textFaint, fontSize: 15, textAlign: 'center', marginTop: 18 },
})
