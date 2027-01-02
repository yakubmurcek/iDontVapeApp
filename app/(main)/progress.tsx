/**
 * Progress: runs and totals, cravings per day, money and goal, patterns, and
 * the full sourced timeline.
 */
import { Tube } from '@/components/ui/Gem'
import { Glass } from '@/components/ui/Glass'
import { CravingChart } from '@/components/progress/CravingChart'
import { ShareCard } from '@/components/share/ShareCard'
import { CloudPeek } from '@/components/cloud/CloudPeek'
import { Tabs } from '@/components/ui/Tabs'
import { HeaderPill } from '@/components/sheet/HeaderPill'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Radius, Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { TIMELINE, formatStageTime, nextStage } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_TRIGGERS, useLogsStore } from '@/store/logsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { captureAndShare } from '@/utils/shareCard'
import { cravingSeries, cravingTrend, lastWorkingTactic, topTrigger } from '@/utils/checkins'
import { parseAmount, totalRestLine } from '@/utils/format'
import { deviceLocale } from '@/utils/locale'
import { MS_PER_DAY, MS_PER_HOUR, formatMoney, slipNote } from '@/utils/quit'
import { useRouter } from 'expo-router'
import { Check, ChevronRight, Info, Pencil } from 'lucide-react-native'
import React, { useMemo, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

const TOTAL_EXPLAINED =
  'Total counts your time since your start date. A slip never lowers it: it rests for up to a day, then grows again.'

/** One part at a time: the screen used to be five screens long. */
const TABS = [
  { id: 'cravings', label: 'Cravings' },
  { id: 'money', label: 'Money' },
  { id: 'body', label: 'Body' },
] as const
type Tab = (typeof TABS)[number]['id']

export default function Progress() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  // A forced break only while each half still fits on a line.
  const { fontScale } = useWindowDimensions()
  const router = useRouter()
  const quit = useQuit()
  const logs = useLogsStore((s) => s.logs)
  const moneyGoal = useUserStore((s) => s.moneyGoal)
  const setMoneyGoal = useUserStore((s) => s.setMoneyGoal)
  const locale = deviceLocale()

  const series = useMemo(() => cravingSeries(logs, 14, quit.now), [logs, quit.now])
  const trend = cravingTrend(series)
  const top = topTrigger(logs, 30, quit.now)
  const worked = lastWorkingTactic(logs)
  const beaten = logs.filter((l) => l.entryType === 'cravingResisted').length
  const checkIns = logs.filter((l) => l.entryType === 'checkIn').length
  const runHours = quit.currentRunMs / MS_PER_HOUR
  const nextId = nextStage(runHours)?.id
  /** Whole days, or hours while still under a day, so day one isn't a row of zeros. */
  const days = (ms: number) => {
    const inDays = ms >= MS_PER_DAY
    const n = Math.floor(ms / (inDays ? MS_PER_DAY : MS_PER_HOUR))
    return { value: String(n), unit: `${inDays ? 'day' : 'hour'}${n === 1 ? '' : 's'}` }
  }

  const [tab, setTab] = useState<Tab>('cravings')
  const [explainTotal, setExplainTotal] = useState(false)

  const shareRef = useRef<View>(null)
  const [sharing, setSharing] = useState(false)
  const share = async () => {
    setSharing(true)
    track(ANALYTICS_EVENTS.shareProgressTapped, {
      days: Math.floor(quit.currentRunMs / MS_PER_DAY),
    })
    const result = await captureAndShare(shareRef)
    setSharing(false)
    if (!result.shared) Alert.alert("Couldn't share", 'Something went wrong making the image.')
  }

  const [editingGoal, setEditingGoal] = useState(false)
  const [goalLabel, setGoalLabel] = useState('')
  const [goalAmount, setGoalAmount] = useState('')
  const parsedGoal = parseAmount(goalAmount)

  const editGoal = () => {
    setGoalLabel(moneyGoal?.label ?? '')
    setGoalAmount(moneyGoal ? String(moneyGoal.amount) : '')
    setEditingGoal(true)
  }

  const saveGoal = () => {
    if (!parsedGoal || !goalLabel.trim()) return
    setMoneyGoal({ label: goalLabel.trim(), amount: parsedGoal })
    // The amount stays on the device (privacy policy, section 1).
    track(ANALYTICS_EVENTS.quitFundGoalSet, {})
    setEditingGoal(false)
  }

  const goalProgress = moneyGoal ? Math.min(1, quit.saved / moneyGoal.amount) : 0
  const goalPercent = Math.floor(goalProgress * 100)
  const daysToGoal =
    moneyGoal && quit.weeklySpend > 0 && quit.saved < moneyGoal.amount
      ? Math.ceil(
          (moneyGoal.amount - quit.saved) / (quit.weeklySpend / 7) +
            quit.totalRestsForMs / MS_PER_DAY,
        )
      : null

  const label = (ms: number) => Object.values(days(ms)).join(' ')
  const sameRun =
    label(quit.currentRunMs) === label(quit.longestRunMs) &&
    label(quit.longestRunMs) === label(quit.totalVapeFreeMs)
  // Said softly while it is fresh: the total itself no longer shows a slip.
  const afterSlip = [
    slipNote(quit.slipDays > 0 ? quit.runStart : null, quit.now),
    totalRestLine(quit.totalRestsForMs),
  ]
    .filter(Boolean)
    .join(' ')
  const noPatterns = beaten === 0 && !top && !worked && quit.slipDays === 0

  const toggleTotal = () => {
    if (!explainTotal) AccessibilityInfo.announceForAccessibility(TOTAL_EXPLAINED)
    setExplainTotal(!explainTotal)
  }

  return (
    <SheetScreen
      title="Progress"
      action={
        <HeaderPill
          title="Share"
          spoken="Share my progress"
          busy={sharing}
          onPress={() => void share()}
        />
      }
    >
      <CloudPeek
        mood="proud"
        line={`Look how far${fontScale > 1.35 ? ' ' : '\n'}you've come.`}
      />
      <View style={styles.tiles}>
        <Glass radius={Radius.lg} />
        {sameRun ? (
          // Early on (no slip yet) all three are the same number: show it once.
          <Tile
            {...days(quit.totalVapeFreeMs)}
            label="vape-free, your longest run yet"
            color={colors.success}
            expanded={explainTotal}
            onPress={toggleTotal}
          />
        ) : (
          <>
            <Tile
              {...days(quit.currentRunMs)}
              label="current run"
              color={colors.text}
            />
            <Tile
              {...days(quit.longestRunMs)}
              label="longest run"
              color={colors.text}
            />
            <Tile
              {...days(quit.totalVapeFreeMs)}
              label="total"
              spoken="total vape-free"
              color={colors.success}
              expanded={explainTotal}
              onPress={toggleTotal}
            />
          </>
        )}
      </View>
      <View
        style={styles.offscreen}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <ShareCard
          ref={shareRef}
          runMs={quit.currentRunMs}
          money={quit.weeklySpend > 0 ? formatMoney(quit.saved, quit.currency, locale) : null}
          cravingsBeaten={beaten}
        />
      </View>
      {afterSlip ? (
        <Text style={[styles.muted, styles.center, styles.afterSlip]}>{afterSlip}</Text>
      ) : null}
      {explainTotal ? <Text style={[styles.fine, styles.center]}>{TOTAL_EXPLAINED}</Text> : null}

      <Tabs
        options={TABS}
        value={tab}
        onChange={setTab}
      />

      {tab === 'cravings' ? (
        <>
          <Card
            label="Cravings, last 14 days"
            style={styles.card}
          >
            {checkIns === 0 ? (
              <Text style={styles.muted}>Check in once a day and your cravings show up here.</Text>
            ) : (
              <>
                <CravingChart days={series} />
                {trend ? (
                  <Text style={styles.trend}>
                    {trend === 'down'
                      ? 'Fewer cravings than before.'
                      : trend === 'up'
                        ? 'More cravings lately. Worth a look at what changed.'
                        : 'About the same as before.'}
                  </Text>
                ) : null}
              </>
            )}
          </Card>

          <Card
            label="Patterns"
            style={styles.card}
          >
            {noPatterns ? (
              <Text style={styles.muted}>
                Beat a craving with &ldquo;I&apos;m craving&rdquo; and what sets it off, and what
                helps, shows up here.
              </Text>
            ) : (
              <>
                <Row
                  label="Cravings beaten"
                  value={String(beaten)}
                />
                <Row
                  label="Top trigger, 30 days"
                  value={
                    top
                      ? (CRAVING_TRIGGERS.find((t) => t.id === top.trigger)?.label ?? 'Other')
                      : 'Not yet'
                  }
                />
                <Row
                  label="What worked last"
                  value={worked ?? 'Not yet'}
                />
                <Row
                  label="Slip days"
                  value={quit.slipDays === 0 ? 'None' : String(quit.slipDays)}
                  last
                />
              </>
            )}
          </Card>

          <Pressable
            onPress={() => router.navigate('/(main)/logs')}
            style={styles.logLink}
            accessibilityRole="button"
          >
            <Glass
              radius={Radius.lg}
              kind="control"
            />
            <Text style={styles.logLinkText}>Full log</Text>
            <ChevronRight
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        </>
      ) : null}

      {tab === 'money' ? (
        <Card style={styles.card}>
          {quit.weeklySpend > 0 ? (
            <>
              <Text style={[styles.big, TABULAR, { color: colors.success }]}>
                {formatMoney(quit.saved, quit.currency, locale)}
              </Text>
              <Text style={styles.muted}>
                saved, at {formatMoney(quit.weeklySpend, quit.currency, locale)} a week
              </Text>
            </>
          ) : (
            <Text style={styles.muted}>Add what you used to spend in Settings to count this.</Text>
          )}

          {moneyGoal && !editingGoal ? (
            <Pressable
              onPress={editGoal}
              accessibilityRole="button"
              accessibilityLabel={`Goal: ${moneyGoal.label}. ${goalPercent}% saved. Edit`}
              style={styles.goal}
            >
              <View style={styles.goalHead}>
                <Text style={[styles.goalLabel, styles.flex]}>{moneyGoal.label}</Text>
                <Pencil
                  size={14}
                  color={colors.textFaint}
                />
                <Text style={[styles.goalAmount, TABULAR]}>
                  {formatMoney(moneyGoal.amount, quit.currency, locale)}
                </Text>
              </View>
              <Tube
                progress={goalProgress}
                color="mint"
                height={14}
                style={{ marginTop: 10 }}
              />
              <Text style={styles.fine}>
                {goalProgress >= 1
                  ? 'You have it. Go get it.'
                  : daysToGoal
                    ? `${goalPercent}% there. About ${daysToGoal} more vape-free ${daysToGoal === 1 ? 'day' : 'days'}.`
                    : `${goalPercent}% there.`}
              </Text>
            </Pressable>
          ) : null}

          {editingGoal ? (
            <View style={styles.goalForm}>
              <TextInput
                value={goalLabel}
                onChangeText={setGoalLabel}
                placeholder="What for? e.g. New headphones"
                placeholderTextColor={colors.textFaint}
                maxLength={40}
                style={styles.input}
                accessibilityLabel="Goal name"
              />
              <TextInput
                value={goalAmount}
                onChangeText={setGoalAmount}
                placeholder={`Amount in ${quit.currency}`}
                placeholderTextColor={colors.textFaint}
                keyboardType="decimal-pad"
                maxLength={8}
                style={styles.input}
                accessibilityLabel="Goal amount"
              />
              <View style={styles.formRow}>
                <Button
                  title="Save"
                  onPress={saveGoal}
                  disabled={!parsedGoal || !goalLabel.trim()}
                  style={styles.flex}
                />
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setEditingGoal(false)}
                  style={styles.flex}
                />
              </View>
              {moneyGoal ? (
                <Button
                  title="Remove goal"
                  variant="ghost"
                  onPress={() => {
                    setMoneyGoal(null)
                    setEditingGoal(false)
                  }}
                />
              ) : null}
            </View>
          ) : null}

          {!moneyGoal && !editingGoal && quit.weeklySpend > 0 ? (
            <Button
              title="Save toward something"
              variant="secondary"
              onPress={editGoal}
              style={styles.goalButton}
            />
          ) : null}
        </Card>
      ) : null}

      {tab === 'body' ? (
        <>
          <Text style={styles.section}>What happens after your last vape</Text>
          <View style={styles.timeline}>
            <View style={styles.spine} />
            {TIMELINE.map((stage, i) => {
              const reached = stage.hours <= runHours
              const isNext = stage.id === nextId
              return (
                <Animated.View
                  key={stage.id}
                  entering={FadeInDown.delay(200 + Math.min(i, 8) * 55)
                    .springify()
                    .damping(18)}
                >
                  <Pressable
                    style={({ pressed }) => [styles.stage, pressed && styles.pressed]}
                    onPress={() =>
                      router.navigate({ pathname: '/(main)/stage', params: { id: stage.id } })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${formatStageTime(stage.hours)}: ${stage.title}${reached ? ', reached' : ''}`}
                    accessibilityHint="Opens the full text and its source"
                  >
                    <View
                      style={[
                        styles.marker,
                        reached && styles.markerOn,
                        isNext && styles.markerNext,
                      ]}
                    >
                      {reached ? (
                        <Check
                          size={13}
                          color={colors.onAccent}
                          strokeWidth={3}
                        />
                      ) : null}
                    </View>
                    <View style={styles.flex}>
                      <View style={styles.stageHead}>
                        <Text style={[styles.stageTime, reached && styles.stageTimeOn]}>
                          {formatStageTime(stage.hours)}
                        </Text>
                        {isNext ? <Text style={styles.nextPill}>Next</Text> : null}
                      </View>
                      <Text style={[styles.stageTitle, !reached && styles.dim]}>{stage.title}</Text>
                      {/* Only the stage ahead says more; the others open on a tap. */}
                      {isNext ? (
                        <Text
                          style={styles.stageBody}
                          numberOfLines={3}
                        >
                          {stage.body}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                </Animated.View>
              )
            })}
          </View>
          <Text style={styles.fine}>
            From studies of people who quit nicotine, many of them vapers. Everyone is different;
            these are typical times, not promises.
          </Text>
        </>
      ) : null}
    </SheetScreen>
  )
}

function Tile({
  value,
  unit,
  label,
  spoken = label,
  color,
  expanded,
  onPress,
}: {
  value: string
  unit: string
  label: string
  /** The full wording for VoiceOver. */
  spoken?: string
  /** Required: left out, `{ color: undefined }` wipes the style's own colour and iOS draws black on the night sky. */
  color: string
  expanded?: boolean
  /** Shows how the number is counted. */
  onPress?: () => void
}) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      style={styles.tile}
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${value} ${unit}, ${spoken}`}
      accessibilityState={onPress ? { expanded } : undefined}
      accessibilityHint={onPress ? 'Shows how it is counted' : undefined}
    >
      <Text
        style={[styles.tileValue, TABULAR, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
        <Text style={styles.tileUnit}> {unit}</Text>
      </Text>
      <View style={styles.tileFoot}>
        <Text style={styles.tileLabel}>{label}</Text>
        {onPress ? (
          <Info
            size={13}
            color={colors.textFaint}
          />
        ) : null}
      </View>
    </Pressable>
  )
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const styles = useStyles(makeStyles)
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    center: { textAlign: 'center' },
    offscreen: { position: 'absolute', left: -10000, top: 0 },
    // One card, three numbers: no box around each.
    tiles: {
      flexDirection: 'row',
      borderRadius: Radius.lg,
      paddingVertical: 20,
      paddingHorizontal: 8,
    },
    tile: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
    tileFoot: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    tileValue: {
      ...Rounded,
      color: colors.text,
      fontSize: 30,
      fontWeight: '900',
      textAlign: 'center',
    },
    tileLabel: {
      ...Rounded,
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
      marginTop: 2,
      textAlign: 'center',
    },
    tileUnit: { fontSize: 14, fontWeight: '700' },
    afterSlip: { marginTop: 12 },
    fine: { color: colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 8 },
    card: { marginTop: 12 },
    muted: { color: colors.textMuted, fontSize: 15, lineHeight: 21 },
    trend: { color: colors.text, fontSize: 15, marginTop: 14 },
    big: { ...Rounded, color: colors.text, fontSize: 36, fontWeight: '900' },
    goal: { marginTop: 18 },
    goalHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    goalLabel: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '800' },
    goalAmount: { color: colors.textMuted, fontSize: 16 },
    goalForm: { marginTop: 16, gap: 10 },
    formRow: { flexDirection: 'row', gap: 8 },
    goalButton: { marginTop: 16 },
    input: {
      // In a browser an unpositioned field would sit under the glass.
      position: 'relative',
      color: colors.text,
      fontSize: 16,
      backgroundColor: colors.surfaceRaised,
      borderRadius: Radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      gap: 12,
    },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
    rowLabel: { color: colors.textMuted, fontSize: 15, flex: 1 },
    rowValue: { ...Rounded, color: colors.text, fontSize: 15, fontWeight: '800' },
    logLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 16,
      padding: 18,
      borderRadius: Radius.lg,
    },
    logLinkText: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '800' },
    section: { ...Rounded, color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 16 },
    timeline: { marginTop: 18, gap: 20 },
    spine: {
      position: 'absolute',
      left: 12,
      top: 14,
      bottom: 14,
      width: 2,
      borderRadius: 1,
      backgroundColor: colors.border,
    },
    stage: { flexDirection: 'row', gap: 14 },
    pressed: { opacity: 0.7 },
    marker: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    markerOn: { backgroundColor: colors.fillMint, borderColor: colors.fillMint },
    markerNext: { borderColor: colors.fillPink, borderWidth: 3 },
    stageHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stageTime: {
      ...Rounded,
      color: colors.textFaint,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    stageTimeOn: { color: colors.success },
    nextPill: {
      ...Rounded,
      color: colors.pink,
      fontSize: 11,
      fontWeight: '800',
      backgroundColor: 'rgba(255, 140, 190, 0.2)',
      borderRadius: Radius.pill,
      overflow: 'hidden',
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    stageTitle: { ...Rounded, color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 2 },
    dim: { color: colors.textMuted },
    stageBody: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  })
