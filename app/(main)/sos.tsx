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
import { Breather } from '@/components/sos/Breather'
import { CalmLines, type CalmLine } from '@/components/sos/CalmLines'
import { CravingSea } from '@/components/sos/CravingSea'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Orb, OrbGrid, OrbTile } from '@/components/ui/OrbTile'
import { PressableScale } from '@/components/ui/PressableScale'
import { Colors, Night, Rounded, TABULAR } from '@/constants/Colors'
import { TACTIC_ART, TRIGGER_ART } from '@/constants/cravingArt'
import { useScreenReader } from '@/hooks/useScreenReader'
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
import { ArrowRight, LifeBuoy } from 'lucide-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInRight, ZoomIn, useReducedMotion } from 'react-native-reanimated'
import { Burst } from '@/components/ui/Burst'
import { SourceLink } from '@/components/today/StageCard'
import { TIMELINE } from '@/constants/timeline'

/** HSE, "Individual cravings usually pass in 3 to 5 minutes" (constants/timeline.ts). */
const CRAVING_SOURCE = TIMELINE.find((s) => s.id === 'cravingsComeAndGo')

/** Smaller cloud on a small phone, so the pictures to tap still fit under it. */
const heroSize = (windowHeight: number) => Math.round(Math.min(150, windowHeight * 0.165))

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
  const reduceMotion = useReducedMotion()
  const reading = useScreenReader()
  const { height, fontScale } = useWindowDimensions()
  const hero = heroSize(height)
  // The water starts under the cloud, over the foot of the ring.
  const water = hero + 56 - 78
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
        : 'Most cravings pass within minutes. Stay with this for 15.',
      extra: CRAVING_SOURCE ? <SourceLink stage={CRAVING_SOURCE} /> : undefined,
    },
    ...(motivation.trim()
      ? [{ id: 'why', label: 'You said', text: `“${motivation.trim()}”` }]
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
        <View style={[styles.sea, { top: water }]}>
          <CravingSea
            part="back"
            progress={progress}
          />
        </View>
        <Breather
          size={hero}
          progress={progress}
          top={
            <Text
              style={[styles.timer, TABULAR]}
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
          front={
            <View style={[styles.sea, styles.wide, { top: water }]}>
              <CravingSea
                part="front"
                progress={progress}
              />
            </View>
          }
        />

        <LinearGradient
          colors={[Night.deep, Night.bottom]}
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
                <Pressable
                  onPress={() => setStep('try')}
                  accessibilityRole="button"
                  hitSlop={12}
                >
                  <Text style={styles.skip}>{trigger ? 'Next' : 'Skip'}</Text>
                </Pressable>
              </View>
              <OrbGrid
                label="What set it off?"
                columns={5}
              >
                {triggerOptions.map((t) => (
                  <OrbTile
                    key={t.id}
                    art={TRIGGER_ART[t.id]}
                    label={t.label}
                    selected={trigger === t.id}
                    dimmed={trigger !== null && trigger !== t.id}
                    onPress={() => pickTrigger(t.id)}
                  />
                ))}
              </OrbGrid>
            </Animated.View>
          ) : (
            <Animated.View
              key="try"
              entering={reduceMotion ? FadeIn : FadeInRight.springify().damping(18).stiffness(170)}
            >
              <View style={styles.head}>
                <Text
                  style={styles.q}
                  accessibilityRole="header"
                >
                  Try something
                </Text>
                <PressableScale
                  onPress={() => setStep('trigger')}
                  accessibilityRole="button"
                  accessibilityLabel={
                    trigger
                      ? `Set off by ${triggerInfo(trigger).label}. Change`
                      : 'What set it off?'
                  }
                  hitSlop={8}
                  style={styles.back}
                >
                  {trigger ? (
                    <Orb
                      art={TRIGGER_ART[trigger]}
                      size={24}
                    />
                  ) : null}
                  <Text
                    style={styles.backText}
                    maxFontSizeMultiplier={1.4}
                  >
                    {trigger ? triggerInfo(trigger).label : 'What set it off?'}
                  </Text>
                </PressableScale>
              </View>

              {trigger && planned ? (
                <View
                  style={styles.plan}
                  accessible
                  accessibilityLabel={`Your plan. ${planSentence(trigger, planned)}`}
                >
                  <View style={styles.planArt}>
                    <Orb
                      art={TRIGGER_ART[trigger]}
                      size={44}
                    />
                    <ArrowRight
                      size={20}
                      color={Colors.textMuted}
                      strokeWidth={3}
                    />
                    <Orb
                      art={TACTIC_ART[planned]}
                      size={44}
                    />
                  </View>
                  <Text style={styles.planText}>{planSentence(trigger, planned)}</Text>
                </View>
              ) : null}

              <OrbGrid label="Try something">
                {tactics.map((t) => (
                  <OrbTile
                    key={t}
                    art={TACTIC_ART[t]}
                    label={tacticChip(t)}
                    tag={
                      t === planned ? 'Your plan' : t === worked ? 'Worked last time' : undefined
                    }
                    selected={tactic === t}
                    dimmed={tactic !== null && tactic !== t}
                    onPress={() => {
                      tacticFromPlan.current = false
                      setTactic(tactic === t ? null : t)
                    }}
                  />
                ))}
              </OrbGrid>
            </Animated.View>
          )}

          <Pressable
            onPress={() => router.push('/(main)/help')}
            accessibilityRole="button"
            accessibilityHint="Opens Extra help"
            style={({ pressed }) => [styles.help, pressed && { opacity: 0.6 }]}
            hitSlop={8}
          >
            <LifeBuoy
              size={18}
              color={Colors.accent}
            />
            <Text style={styles.helpText}>More than an app can do: free support and medicine</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </SheetScreen>
  )
}

const styles = StyleSheet.create({
  answers: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Large text: one under the other, "I made it" on top.
  stacked: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  main: { flex: 1 },
  body: { paddingBottom: 0 },
  scene: { marginHorizontal: -20 },
  sea: { ...StyleSheet.absoluteFillObject },
  // Inside the breather, which is as wide as the screen; tall enough to cover the ring's foot.
  wide: { bottom: -4 },
  under: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  timer: { ...Rounded, color: Colors.text, fontSize: 23, fontWeight: '900' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 40,
    marginTop: 8,
    marginBottom: 8,
  },
  q: { ...Rounded, flexShrink: 1, color: Colors.text, fontSize: 19, fontWeight: '900' },
  skip: { ...Rounded, color: Colors.textMuted, fontSize: 15, fontWeight: '700' },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    borderRadius: 20,
    minHeight: 36,
    paddingLeft: 6,
    paddingRight: 14,
    backgroundColor: Colors.surfaceRaised,
  },
  backText: { ...Rounded, color: Colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  planArt: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  planText: {
    ...Rounded,
    flex: 1,
    color: Colors.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  help: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, paddingVertical: 6 },
  helpText: { flex: 1, color: Colors.accent, fontSize: 15, fontWeight: '700' },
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
