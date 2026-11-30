/**
 * Progress: runs and totals, cravings per day, money and goal, patterns, and
 * the full sourced timeline.
 */
import { CravingChart } from '@/components/progress/CravingChart'
import { ShareCard } from '@/components/share/ShareCard'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { SourceLink } from '@/components/today/StageCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Colors, Radius, TABULAR } from '@/constants/Colors'
import { TIMELINE, formatStageTime } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_TRIGGERS, useLogsStore } from '@/store/logsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { captureAndShare } from '@/utils/shareCard'
import { cravingSeries, cravingTrend, lastWorkingTactic, topTrigger } from '@/utils/checkins'
import { parseAmount } from '@/utils/format'
import { deviceLocale } from '@/utils/locale'
import { MS_PER_DAY, MS_PER_HOUR, formatMoney } from '@/utils/quit'
import { useRouter } from 'expo-router'
import { Check, ChevronRight } from 'lucide-react-native'
import React, { useMemo, useRef, useState } from 'react'
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

export default function Progress() {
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
  /** Whole days, or hours while still under a day, so day one isn't a row of zeros. */
  const days = (ms: number) =>
    ms >= MS_PER_DAY ? String(Math.floor(ms / MS_PER_DAY)) : `${Math.floor(ms / MS_PER_HOUR)}h`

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
  const [goalLabel, setGoalLabel] = useState(moneyGoal?.label ?? '')
  const [goalAmount, setGoalAmount] = useState(moneyGoal ? String(moneyGoal.amount) : '')
  const parsedGoal = parseAmount(goalAmount)

  const saveGoal = () => {
    if (!parsedGoal || !goalLabel.trim()) return
    setMoneyGoal({ label: goalLabel.trim(), amount: parsedGoal })
    // The amount stays on the device (privacy policy, section 1).
    track(ANALYTICS_EVENTS.quitFundGoalSet, {})
    setEditingGoal(false)
  }

  const goalProgress = moneyGoal ? Math.min(1, quit.saved / moneyGoal.amount) : 0
  const daysToGoal =
    moneyGoal && quit.weeklySpend > 0 && quit.saved < moneyGoal.amount
      ? Math.ceil((moneyGoal.amount - quit.saved) / (quit.weeklySpend / 7))
      : null

  return (
    <SheetScreen title="Progress">
      <View style={styles.tiles}>
        <Tile
          value={days(quit.currentRunMs)}
          label="current run"
        />
        <Tile
          value={days(quit.longestRunMs)}
          label="longest run"
        />
        <Tile
          value={days(quit.totalVapeFreeMs)}
          label="vape-free in total"
        />
      </View>
      <Button
        title="Share my progress"
        variant="secondary"
        onPress={() => void share()}
        loading={sharing}
        style={styles.shareButton}
      />
      <View
        style={styles.offscreen}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <ShareCard
          ref={shareRef}
          days={Math.floor(quit.currentRunMs / MS_PER_DAY)}
          money={quit.weeklySpend > 0 ? formatMoney(quit.saved, quit.currency, locale) : null}
          cravingsBeaten={beaten}
        />
      </View>
      <Text style={styles.fine}>
        Total counts all the time since you quit, minus a day for each day with a slip.
      </Text>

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
                  ? 'Fewer cravings than a week ago.'
                  : trend === 'up'
                    ? 'More cravings lately. Worth a look at what changed.'
                    : 'About the same as a week ago.'}
              </Text>
            ) : null}
          </>
        )}
      </Card>

      <Card
        label="Money"
        style={styles.card}
      >
        {quit.weeklySpend > 0 ? (
          <>
            <Text style={[styles.big, TABULAR]}>
              {formatMoney(quit.saved, quit.currency, locale)}
            </Text>
            <Text style={styles.muted}>
              not spent, at {formatMoney(quit.weeklySpend, quit.currency, locale)} a week
            </Text>
          </>
        ) : (
          <Text style={styles.muted}>Add what you used to spend in Settings to count this.</Text>
        )}

        {moneyGoal && !editingGoal ? (
          <Pressable
            onPress={() => setEditingGoal(true)}
            accessibilityRole="button"
            accessibilityLabel={`Goal ${moneyGoal.label}. Edit`}
            style={styles.goal}
          >
            <View style={styles.goalHead}>
              <Text style={styles.goalLabel}>{moneyGoal.label}</Text>
              <Text style={[styles.goalAmount, TABULAR]}>
                {formatMoney(moneyGoal.amount, quit.currency, locale)}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${goalProgress * 100}%` }]} />
            </View>
            <Text style={styles.fine}>
              {goalProgress >= 1
                ? 'You have it. Go get it.'
                : daysToGoal
                  ? `About ${daysToGoal} more vape-free days`
                  : ''}
            </Text>
          </Pressable>
        ) : null}

        {editingGoal ? (
          <View style={styles.goalForm}>
            <TextInput
              value={goalLabel}
              onChangeText={setGoalLabel}
              placeholder="What for? e.g. New headphones"
              placeholderTextColor={Colors.textFaint}
              maxLength={40}
              style={styles.input}
              accessibilityLabel="Goal name"
            />
            <TextInput
              value={goalAmount}
              onChangeText={setGoalAmount}
              placeholder={`Amount in ${quit.currency}`}
              placeholderTextColor={Colors.textFaint}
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
              {moneyGoal ? (
                <Button
                  title="Remove"
                  variant="ghost"
                  onPress={() => {
                    setMoneyGoal(null)
                    setEditingGoal(false)
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}

        {!moneyGoal && !editingGoal && quit.weeklySpend > 0 ? (
          <Button
            title="Save toward something"
            variant="secondary"
            onPress={() => setEditingGoal(true)}
            style={styles.goalButton}
          />
        ) : null}
      </Card>

      <Card
        label="Patterns"
        style={styles.card}
      >
        <Row
          label="Cravings beaten"
          value={String(beaten)}
        />
        <Row
          label="Most common trigger (30 days)"
          value={top ? (CRAVING_TRIGGERS.find((t) => t.id === top.trigger)?.label ?? '—') : '—'}
        />
        <Row
          label="What worked last"
          value={worked ?? '—'}
        />
        <Row
          label="Slip days"
          value={String(quit.slipDays)}
          last
        />
      </Card>

      <Pressable
        onPress={() => router.push('/(main)/logs')}
        style={styles.logLink}
        accessibilityRole="button"
      >
        <Text style={styles.logLinkText}>Full log</Text>
        <ChevronRight
          size={18}
          color={Colors.textMuted}
        />
      </Pressable>

      <Text style={styles.section}>What happens when you stop</Text>
      <Text style={styles.fine}>
        From studies of people who quit nicotine, many of them vapers. Everyone is different; these
        are typical times, not promises.
      </Text>
      <View style={styles.timeline}>
        {TIMELINE.map((stage) => {
          const reached = stage.hours <= runHours
          return (
            <View
              key={stage.id}
              style={styles.stage}
            >
              <View style={[styles.marker, reached && styles.markerOn]}>
                {reached ? (
                  <Check
                    size={12}
                    color={Colors.onAccent}
                  />
                ) : null}
              </View>
              <View style={styles.flex}>
                <Text style={styles.stageTime}>{formatStageTime(stage.hours)}</Text>
                <Text style={[styles.stageTitle, !reached && styles.dim]}>{stage.title}</Text>
                <Text style={styles.stageBody}>{stage.body}</Text>
                <SourceLink stage={stage} />
              </View>
            </View>
          )
        })}
      </View>
    </SheetScreen>
  )
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, TABULAR]}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  )
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shareButton: { marginTop: 12 },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  tileValue: { color: Colors.text, fontSize: 32, fontWeight: '700' },
  tileLabel: { color: Colors.textFaint, fontSize: 12, marginTop: 2 },
  fine: { color: Colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 8 },
  card: { marginTop: 16 },
  muted: { color: Colors.textMuted, fontSize: 15, lineHeight: 21 },
  trend: { color: Colors.text, fontSize: 15, marginTop: 14 },
  big: { color: Colors.text, fontSize: 34, fontWeight: '700' },
  goal: { marginTop: 18 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between' },
  goalLabel: { color: Colors.text, fontSize: 16, fontWeight: '600' },
  goalAmount: { color: Colors.textMuted, fontSize: 16 },
  track: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceRaised,
    marginTop: 10,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: Colors.accent },
  goalForm: { marginTop: 16, gap: 10 },
  formRow: { flexDirection: 'row', gap: 8 },
  goalButton: { marginTop: 16 },
  input: {
    color: Colors.text,
    fontSize: 16,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, gap: 12 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  rowLabel: { color: Colors.textMuted, fontSize: 15, flex: 1 },
  rowValue: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  logLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    padding: 18,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  logLinkText: { color: Colors.text, fontSize: 16, fontWeight: '600' },
  section: { color: Colors.text, fontSize: 20, fontWeight: '700', marginTop: 32 },
  timeline: { marginTop: 16, gap: 22 },
  stage: { flexDirection: 'row', gap: 14 },
  marker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  markerOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  stageTime: { color: Colors.accent, fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  stageTitle: { color: Colors.text, fontSize: 17, fontWeight: '600', marginTop: 2 },
  dim: { color: Colors.textMuted },
  stageBody: { color: Colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: 4 },
})
