/**
 * Logging a slip, without shame: the current run restarts, the total
 * vape-free days and the money saved stay. Optional trigger and a one line
 * note, so the pattern shows up in Progress.
 *
 * Voice (docs/psychology.md): the slip is an event, not who they are ("a
 * slip, not a switch"), and the screen protects confidence by naming the
 * days they already did: across repeated lapses, a drop in confidence
 * predicted the next one (Kirchner, Shiffman & Wileyto 2012, smokers).
 *
 * It ends with one next step, not a dead end (F13: restorative coping after a
 * lapse): "Next time [trigger], I'll…", one pick, then "Commit to
 * tomorrow". The pick rides on tomorrow's commitment, shows on the Today
 * card, and becomes their if-then plan for that trigger (utils/plans.ts).
 *
 * The cloud stays with them: a gentle face while they log it, a happy wiggle
 * when they pick a plan, a proud hop when they commit to tomorrow.
 */
import { glassRim } from '@/components/ui/Glass'
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { OrbStrip, OrbTile } from '@/components/ui/OrbTile'
import { Radius, Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { TACTIC_ART, TRIGGER_ART } from '@/constants/cravingArt'
import { useCloseOnce } from '@/hooks/useCloseOnce'
import { useQuit } from '@/hooks/useQuit'
import {
  CRAVING_TRIGGERS,
  TACTICS,
  type CravingTrigger,
  type Tactic,
  tacticChip,
  useLogsStore,
} from '@/store/logsStore'
import { totalRestLine } from '@/utils/format'
import { planPrompt } from '@/utils/plans'
import { useSosStore } from '@/store/sosStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { lastWorkingTactic } from '@/utils/checkins'
import { commitToTomorrowKey } from '@/utils/dailyLoop'
import { deviceLocale } from '@/utils/locale'
import { syncNotifications } from '@/utils/notificationSync'
import { MS_PER_DAY, computeQuitStats, formatMoney, moneySaved } from '@/utils/quit'
import { writeToJakub } from '@/utils/support'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import React, { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

export default function Slip() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const leave = useCloseOnce()
  const quit = useQuit()
  const recordSlip = useUserStore((s) => s.recordSlip)
  const userTriggers = useUserStore((s) => s.triggers)
  const quitDate = useUserStore((s) => s.quitDate)
  const setPlanFor = useUserStore((s) => s.setPlan)
  const savedPlans = useUserStore((s) => s.plans)
  const [trigger, setTrigger] = useState<CravingTrigger | null>(null)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const [plan, setPlan] = useState<Tactic | null>(null)
  const saveCommit = useLogsStore((s) => s.saveCommit)
  const worked = useLogsStore((s) => lastWorkingTactic(s.logs))
  const cloud = useRef<CloudBuddyHandle>(null)
  const reduceMotion = useReducedMotion()
  const [committing, setCommitting] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (closeTimer.current && clearTimeout(closeTimer.current)), [])

  // The totals once this slip is saved: they stay, then rest for a while.
  const after = computeQuitStats({
    quitDate,
    slipDates: [...quit.slipDates, { at: quit.now.toISOString() }],
    now: quit.now,
  })
  const totalDays = Math.floor(after.totalVapeFreeMs / MS_PER_DAY)
  const rest = totalRestLine(after.totalRestsForMs)
  const savedAfter = moneySaved(quit.weeklySpend, after.totalVapeFreeMs)
  const options = [
    ...CRAVING_TRIGGERS.filter((t) => userTriggers.includes(t.id)),
    ...CRAVING_TRIGGERS.filter((t) => !userTriggers.includes(t.id)),
  ]
  // Once: the header close, "Not now" and the delayed close can race.
  const closed = useRef(false)
  const close = () => {
    if (closed.current) return
    closed.current = true
    if (closeTimer.current) clearTimeout(closeTimer.current)
    // Back down to the Today already under the sheets; replace() stacked a second one.
    router.dismissTo('/(main)')
  }

  // Once: a second tap can land before the next screen is drawn.
  const logged = useRef(false)
  const save = () => {
    if (logged.current) return
    logged.current = true
    recordSlip({ trigger: trigger ?? undefined, note })
    useSosStore.getState().end()
    void syncNotifications()
    setSaved(true)
  }

  const commitToTomorrow = () => {
    if (committing) return
    saveCommit(commitToTomorrowKey(new Date()), plan ?? undefined)
    // The pick is also their if-then plan for this trigger from now on.
    // "Other" has no moment to plan for (Settings does not list it either).
    if (trigger && trigger !== 'other' && plan) setPlanFor(trigger, plan)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    // Only that a plan was picked: the pick itself stays on the device.
    track(ANALYTICS_EVENTS.commitMade, { source: 'slip', has_plan: plan !== null })
    if (reduceMotion) {
      close()
      return
    }
    // A proud hop before the sheet goes.
    setCommitting(true)
    cloud.current?.cheer('proud')
    closeTimer.current = setTimeout(close, 1100)
  }

  if (saved) {
    // Their existing plan for this trigger first, then what worked last.
    const first = (trigger && savedPlans[trigger]) || worked
    const plans = first ? [first, ...TACTICS.filter((t) => t !== first)] : TACTICS
    return (
      <SheetScreen
        title="Logged"
        onClose={close}
        footer={
          <>
            <Button
              title="Commit to tomorrow"
              size="lg"
              onPress={commitToTomorrow}
              disabled={committing}
            />
            <Button
              title="Not now"
              variant="ghost"
              onPress={close}
            />
          </>
        }
      >
        <View style={styles.done}>
          <CloudBuddy
            ref={cloud}
            size={130}
            mood={plan ? 'happy' : 'soft'}
            style={styles.cloud}
          />
          <Text style={styles.doneTitle}>Your new run starts now.</Text>
          <Text style={styles.doneText}>
            {totalDays > 0
              ? `Everything before it still counts: ${totalDays} vape-free ${totalDays === 1 ? 'day' : 'days'}. You know how to do this.`
              : 'Everything before it still counts.'}
          </Text>
        </View>
        <Text style={styles.q}>
          {trigger
            ? `Next time ${planPrompt(trigger).replace(/^When /, '')}`
            : "Next time a craving hits, I'll…"}
        </Text>
        <OrbStrip label={trigger ? planPrompt(trigger) : 'Your plan for next time'}>
          {plans.map((t) => (
            <OrbTile
              key={t}
              art={TACTIC_ART[t]}
              label={tacticChip(t)}
              selected={plan === t}
              onPress={() => {
                if (committing) return
                setPlan(plan === t ? null : t)
                if (plan !== t) cloud.current?.wiggle('happy')
              }}
            />
          ))}
        </OrbStrip>
        <Text style={styles.hint}>
          {trigger
            ? 'It will be on Today tomorrow, and in "I\'m craving" whenever this comes up again.'
            : 'It will be on Today tomorrow. When a craving hits, tap "I\'m craving" first.'}
        </Text>
        {/* Below the plan and quiet: the next step stays "Commit to tomorrow". */}
        <Pressable
          onPress={() => void writeToJakub('slip')}
          disabled={committing}
          accessibilityRole="link"
          style={({ pressed }) => [styles.write, pressed && styles.pressed]}
        >
          <Text style={styles.writeText}>Want to tell someone? Write to Jakub</Text>
        </Pressable>
      </SheetScreen>
    )
  }

  return (
    <SheetScreen
      title="It happens"
      footer={
        <>
          <Button
            title="Log the slip"
            size="lg"
            variant="warm"
            onPress={save}
          />
          <Button
            title="I didn't vape"
            variant="ghost"
            onPress={leave}
          />
        </>
      }
    >
      <View style={styles.hello}>
        <CloudBuddy
          size={110}
          mood="soft"
        />
        <View style={styles.flex}>
          <Text style={styles.leadTitle}>A slip, not a switch.</Text>
          <Text
            style={styles.lead}
            lineBreakStrategyIOS="push-out"
          >
            You&apos;re still someone who doesn&apos;t vape. Here is what stays and what restarts.
          </Text>
        </View>
      </View>

      <View style={styles.compare}>
        <View style={[styles.box, styles.keep]}>
          <Text style={styles.boxLabel}>Stays</Text>
          <Text style={[styles.boxValue, TABULAR]}>
            {totalDays} {totalDays === 1 ? 'day' : 'days'}
          </Text>
          <Text style={styles.boxSub}>vape-free in total</Text>
          {quit.weeklySpend > 0 ? (
            <>
              <Text style={[styles.boxValue, styles.gap, TABULAR]}>
                {formatMoney(savedAfter, quit.currency, deviceLocale())}
              </Text>
              <Text style={styles.boxSub}>saved</Text>
            </>
          ) : null}
        </View>
        <View style={[styles.box, styles.restart]}>
          <Text style={[styles.boxLabel, { color: colors.warm }]}>Restarts</Text>
          <Text style={[styles.boxValue, TABULAR]}>Current run</Text>
          <Text style={styles.boxSub}>back to day 1</Text>
        </View>
      </View>
      {rest ? <Text style={styles.hint}>{rest}</Text> : null}

      <Text style={styles.q}>What set it off?</Text>
      <OrbStrip label="What set it off?">
        {options.map((t) => (
          <OrbTile
            key={t.id}
            art={TRIGGER_ART[t.id]}
            label={t.label}
            selected={trigger === t.id}
            onPress={() => setTrigger(trigger === t.id ? null : t.id)}
          />
        ))}
      </OrbStrip>

      <Card
        label="One line for future you (optional)"
        style={styles.card}
      >
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Friday drinks, someone offered"
          placeholderTextColor={colors.textFaint}
          maxLength={140}
          returnKeyType="done"
          style={styles.input}
          accessibilityLabel="Note about the slip"
        />
      </Card>
    </SheetScreen>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    leadTitle: { ...Rounded, color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 4 },
    lead: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
    hello: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    flex: { flex: 1 },
    cloud: { alignSelf: 'center', marginBottom: 8 },
    compare: { flexDirection: 'row', gap: 12, marginTop: 20 },
    box: { flex: 1, borderRadius: Radius.lg, padding: 16 },
    keep: { backgroundColor: colors.mintDim, ...glassRim(colors.dark) },
    restart: { backgroundColor: colors.warmDim, ...glassRim(colors.dark) },
    boxLabel: {
      color: colors.success,
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 8,
    },
    boxValue: { ...Rounded, color: colors.text, fontSize: 21, fontWeight: '900' },
    boxSub: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
    gap: { marginTop: 12 },
    q: {
      ...Rounded,
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
      marginTop: 28,
      marginBottom: 12,
    },
    card: { marginTop: 24 },
    input: { position: 'relative', color: colors.text, fontSize: 16, paddingVertical: 4 },
    done: { paddingTop: 24, gap: 8 },
    hint: { color: colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 18 },
    write: { minHeight: 44, justifyContent: 'center', marginTop: 10 },
    pressed: { opacity: 0.6 },
    writeText: { color: colors.textMuted, fontSize: 15, textDecorationLine: 'underline' },
    doneTitle: { ...Rounded, color: colors.text, fontSize: 24, fontWeight: '900' },
    doneText: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
  })
