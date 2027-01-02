/**
 * "I'm craving": the cloud breathes with you on a sea that calms down over a
 * real 15 minute countdown. Under it, one thing at a time and mostly in
 * pictures: a line to hold on to (the user's own reason among them), what set
 * it off, then something to try with their plan for it on top; "I made it" or
 * "I slipped" is always in reach. Closing the sheet keeps the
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
import { CloudAtSea } from '@/components/sos/CloudAtSea'
import { useIsFocused } from '@react-navigation/native'
import { CalmLines, type CalmLine } from '@/components/sos/CalmLines'
import { HeaderPill } from '@/components/sheet/HeaderPill'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Orb, OrbStrip, OrbTile } from '@/components/ui/OrbTile'
import { PressableScale } from '@/components/ui/PressableScale'
import { Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { TACTIC_ART, TRIGGER_ART } from '@/constants/cravingArt'
import { useScreenReader } from '@/hooks/useScreenReader'
import { AIR } from '@/constants/Air'
import { useCloseOnce } from '@/hooks/useCloseOnce'
import { useDaylight } from '@/hooks/useDaylight'
import { useNow } from '@/hooks/useQuit'
import {
  CRAVING_TRIGGERS,
  TACTICS,
  type CravingTrigger,
  type Tactic,
  tacticChip,
  triggerInfo,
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
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInRight, ZoomIn, useReducedMotion } from 'react-native-reanimated'
import { Burst } from '@/components/ui/Burst'
import { SourceLink } from '@/components/today/StageCard'
import { TIMELINE } from '@/constants/timeline'

/** HSE, "Individual cravings usually pass in 3 to 5 minutes" (constants/timeline.ts). */
const CRAVING_SOURCE = TIMELINE.find((s) => s.id === 'cravingsComeAndGo')

/** The cloud gets whatever height the text, the strip and the buttons leave. */
const heroSize = (windowHeight: number) =>
  Math.round(Math.min(214, Math.max(110, windowHeight - 620)))

export default function Sos() {
  const styles = useStyles(makeStyles)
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
  const progress = 1 - remaining / SOS_MS
  const finished = remaining === 0
  const worked = lastWorkingTactic(logs)
  const beaten = logs.filter((l) => l.entryType === 'cravingResisted').length

  // Put the user's own triggers first.
  const triggerOptions = [
    ...CRAVING_TRIGGERS.filter((t) => userTriggers.includes(t.id)),
    ...CRAVING_TRIGGERS.filter((t) => !userTriggers.includes(t.id)),
  ]

  // One question at a time: what set it off, then what to try.
  const [step, setStep] = useState<'trigger' | 'try'>('trigger')
  const toTry = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (toTry.current && clearTimeout(toTry.current)), [])
  const isFocused = useIsFocused()
  const air = AIR[useDaylight()]
  const reduceMotion = useReducedMotion()
  const reading = useScreenReader()
  const { height, fontScale } = useWindowDimensions()
  const hero = heroSize(height)
  const planned = trigger ? plans[trigger] : undefined
  // Their plan first, then what worked last time.
  const firsts = [planned, worked].filter((t): t is Tactic => !!t)
  const tactics = [...new Set([...firsts, ...TACTICS])]

  const pickTrigger = (id: CravingTrigger) => {
    setTrigger(id)
    // Their plan for it becomes the thing to try, unless they tapped one
    // themselves. A plan-picked tactic follows the trigger, or clears.
    const picked = tacticForTrigger(tactic, tacticFromPlan.current, plans[id])
    tacticFromPlan.current = picked.fromPlan
    setTactic(picked.tactic)
    // Long enough to see the pick land, then on to what to do about it.
    if (toTry.current) clearTimeout(toTry.current)
    // With VoiceOver the list must not vanish under the finger: "Next" leads on.
    if (!reading) toTry.current = setTimeout(() => setStep('try'), 450)
  }

  const lines: CalmLine[] = [
    {
      id: 'time',
      text: finished
        ? 'Fifteen minutes. The urge has most likely passed.'
        : 'Most cravings pass within minutes.\nStay with this for 15.',
      extra: CRAVING_SOURCE ? (
        <SourceLink
          stage={CRAVING_SOURCE}
          short
        />
      ) : undefined,
    },
    ...(motivation.trim()
      ? [{ id: 'why', label: 'You said', text: `“${motivation.trim()}”`, maxLines: 3 }]
      : []),
    {
      id: 'ride',
      label: 'Ride the urge',
      text: "Notice where you feel it. Let it rise and fall, like a wave. You don't have to act on it.",
    },
  ]

  useEffect(() => {
    useSosStore.getState().begin()
    track(ANALYTICS_EVENTS.sosOpened, { resumed })
  }, [resumed])

  useEffect(() => {
    if (finished)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }, [finished])

  const close = useCloseOnce()

  // Once: a second tap can land before the next screen is drawn.
  const answered = useRef(false)
  const handleMadeIt = () => {
    if (answered.current) return
    answered.current = true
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
              Saved &quot;{tactic}&quot;. Next time, it will be near the top.
            </Text>
          ) : null}
        </View>
      </SheetScreen>
    )
  }

  return (
    <SheetScreen
      title="Ride it out"
      action={
        <HeaderPill
          title="Free help"
          spoken="More than an app can do: free support and medicine"
          onPress={() => router.navigate('/(main)/help')}
        />
      }
      contentStyle={styles.body}
      footer={
        // Side by side, so the pictures above keep their room.
        <View style={[styles.answers, fontScale > 1.35 && styles.stacked]}>
          <Button
            title="I slipped"
            variant="ghost"
            onPress={() => router.replace('/(main)/slip')}
          />
          <View style={fontScale > 1.35 ? undefined : styles.main}>
            <Button
              title="I made it"
              size="lg"
              onPress={handleMadeIt}
            />
          </View>
        </View>
      }
    >
      <View style={styles.scene}>
        <CloudAtSea
          size={hero}
          progress={progress}
          active={isFocused}
          timer={
            <Text
              style={[styles.timer, TABULAR, hero < 150 && styles.timerSmall]}
              maxFontSizeMultiplier={1.2}
              accessibilityLabel={
                finished
                  ? 'Fifteen minutes done'
                  : `${Math.floor(remaining / 60000)} minutes ${Math.floor((remaining % 60000) / 1000)} seconds left`
              }
            >
              {finished ? 'Done' : formatCountdown(remaining)}
            </Text>
          }
        />

        <LinearGradient
          colors={[air.deep, `${air.deep}00`]}
          locations={[0, 0.4]}
          style={styles.under}
        >
          <CalmLines
            lines={lines}
            pin={finished ? 'time' : undefined}
          />

          {step === 'trigger' ? (
            <Animated.View
              key="trigger"
              entering={FadeIn.duration(250)}
            >
              <View style={styles.head}>
                <Text
                  style={styles.q}
                  accessibilityRole="header"
                >
                  What set it off?
                </Text>
                {/* A pick moves on by itself; with VoiceOver on, Next does. */}
                {reading || !trigger ? (
                  <Pressable
                    onPress={() => setStep('try')}
                    accessibilityRole="button"
                    hitSlop={12}
                  >
                    <Text style={styles.next}>{trigger ? 'Next' : 'Skip'}</Text>
                  </Pressable>
                ) : null}
              </View>
              <OrbStrip label="What set it off?">
                {triggerOptions.map((t) => (
                  <OrbTile
                    key={t.id}
                    art={TRIGGER_ART[t.id]}
                    label={t.label}
                    selected={trigger === t.id}
                    onPress={() => pickTrigger(t.id)}
                  />
                ))}
              </OrbStrip>
            </Animated.View>
          ) : (
            <Animated.View
              key="try"
              entering={reduceMotion ? FadeIn : FadeInRight.springify().damping(18).stiffness(170)}
            >
              <PressableScale
                onPress={() => setStep('trigger')}
                accessibilityRole="button"
                accessibilityLabel={
                  trigger && planned
                    ? `Your plan. ${planSentence(trigger, planned)}`
                    : `Set off by ${trigger ? triggerInfo(trigger).label : 'something'}. Try something`
                }
                accessibilityHint="Change what set it off"
                style={styles.head}
              >
                {trigger ? (
                  <Orb
                    art={TRIGGER_ART[trigger]}
                    size={32}
                  />
                ) : null}
                <Text style={styles.q}>
                  {trigger && planned ? planSentence(trigger, planned) : 'Try something'}
                </Text>
              </PressableScale>
              <OrbStrip label="Try something">
                {tactics.map((t) => (
                  <OrbTile
                    key={t}
                    art={TACTIC_ART[t]}
                    label={tacticChip(t)}
                    tag={t === planned ? 'Your plan' : t === worked ? 'It worked' : undefined}
                    selected={tactic === t}
                    onPress={() => {
                      tacticFromPlan.current = false
                      setTactic(tactic === t ? null : t)
                    }}
                  />
                ))}
              </OrbStrip>
            </Animated.View>
          )}
        </LinearGradient>
      </View>
    </SheetScreen>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    answers: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    // Large text: one under the other, "I made it" on top.
    stacked: { flexDirection: 'column-reverse', alignItems: 'stretch' },
    main: { flex: 1 },
    body: { paddingBottom: 0, flexGrow: 1 },
    // Clips the waves at the screen's edges.
    scene: { marginHorizontal: -20, flexGrow: 1, overflow: 'hidden' },
    // Words under the water, the strip down by the thumb, open space between.
    under: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 20,
    },
    timerSmall: { fontSize: 22 },
    timer: { ...Rounded, color: colors.text, fontSize: 28, fontWeight: '900' },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 44,
      marginTop: 26,
    },
    q: {
      ...Rounded,
      flex: 1,
      color: colors.text,
      fontSize: 18,
      lineHeight: 23,
      fontWeight: '800',
    },
    next: { ...Rounded, color: colors.textFaint, fontSize: 16, fontWeight: '800' },
    // Room for the cheer: the list clips what jumps over its top.
    made: { alignItems: 'center', paddingTop: 64 },
    madeNumber: { alignItems: 'center', justifyContent: 'center', minWidth: 160, minHeight: 110 },
    madeBig: { ...Rounded, color: colors.success, fontSize: 80, fontWeight: '900' },
    madeText: {
      ...Rounded,
      color: colors.text,
      fontSize: 20,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 4,
    },
    madeHint: { color: colors.textFaint, fontSize: 15, textAlign: 'center', marginTop: 18 },
  })
