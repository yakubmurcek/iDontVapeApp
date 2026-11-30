/**
 * Today: the home screen.
 *
 * Night-sky look (2026-11 remake), top to bottom: "I haven't vaped in / 12
 * days", the breathing cloud, three progress rings (money, cravings beaten,
 * days, each filling toward its next milestone), progress to the next body
 * stage, the "I'm craving" button, the last seven check-ins, and the stage the
 * user is in now (short; the full text opens in a sheet).
 *
 * The paywall gate (mounted in the group layout) renders its blur here; this
 * is the one route a locked user may sit on.
 */
import { GateOverlay } from '@/components/GateOverlay'
import { CloudHero } from '@/components/today/CloudHero'
import { Ring } from '@/components/today/Ring'
import { StageCard } from '@/components/today/StageCard'
import { WeekStrip, checkInsThisWeek } from '@/components/today/WeekStrip'
import { Night, Radius, Rounded, TABULAR } from '@/constants/Colors'
import { currentStage, formatStageTime, nextStage } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_BUCKETS, MOODS, useLogsStore } from '@/store/logsStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useUserStore } from '@/store/userStore'
import { checkInForDay } from '@/utils/checkins'
import { deviceLocale } from '@/utils/locale'
import {
  CRAVING_MILESTONES,
  DAY_MILESTONES,
  MS_PER_HOUR,
  formatMoney,
  freeHoursLeft,
  nextMilestone,
  nextRoundAmount,
  splitDuration,
} from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import {
  BarChart3,
  CalendarHeart,
  ChevronRight,
  Gift,
  PiggyBank,
  Settings,
  ShieldCheck,
  Wind,
} from 'lucide-react-native'
import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export default function Today() {
  const router = useRouter()
  const quit = useQuit()
  const logs = useLogsStore((s) => s.logs)
  const onboardedAt = useUserStore((s) => s.onboardedAt)
  const moneyGoal = useUserStore((s) => s.moneyGoal)
  const isLocked = usePaywallGateStore((s) => s.isLocked)
  const unlockedBy = usePaywallGateStore((s) => s.unlockedBy)
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  const runHours = quit.currentRunMs / MS_PER_HOUR
  const { days, hours, minutes } = splitDuration(quit.currentRunMs)
  const stage = currentStage(runHours)
  const upcoming = nextStage(runHours)
  const from = stage?.hours ?? 0
  const progress = upcoming ? (runHours - from) / (upcoming.hours - from) : 1

  const count =
    days >= 1
      ? `${days} ${days === 1 ? 'day' : 'days'}`
      : hours >= 1
        ? `${hours}h ${minutes}m`
        : `${minutes} min`

  const cravingsBeaten = logs.filter((l) => l.entryType === 'cravingResisted').length
  const cravingTarget = nextMilestone(cravingsBeaten, CRAVING_MILESTONES)
  const totalDays = Math.floor(quit.totalVapeFreeMs / (24 * MS_PER_HOUR))
  const dayTarget = nextMilestone(totalDays, DAY_MILESTONES)
  const hasSpend = quit.weeklySpend > 0
  const moneyTarget =
    moneyGoal && moneyGoal.amount > quit.saved ? moneyGoal.amount : nextRoundAmount(quit.saved)
  const locale = deviceLocale()

  const todayCheckIn = checkInForDay(logs, quit.now)
  const weekCount = checkInsThisWeek(logs, quit.now)
  const freeLeft = unlockedBy === 'freeWindow' ? freeHoursLeft(onboardedAt, quit.now) : 0

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[Night.skyTop, Night.sky, Night.skyLow, Night.ground, Night.bottom]}
        locations={[0, 0.22, 0.42, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.flex}>
        <View
          style={styles.flex}
          accessibilityElementsHidden={isLocked}
          importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}
        >
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingTop: insets.top }]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topBar}>
              {freeLeft > 0 ? (
                <View style={styles.pill}>
                  <Gift
                    size={16}
                    color={Night.peach}
                    strokeWidth={2.4}
                  />
                  <Text style={styles.pillText}>
                    Free for{' '}
                    {freeLeft >= 48
                      ? `${Math.floor(freeLeft / 24)} more days`
                      : freeLeft === 1
                        ? '1 more hour'
                        : `${freeLeft} more hours`}
                  </Text>
                </View>
              ) : (
                <View />
              )}
              <View style={styles.topActions}>
                <IconButton
                  label="Progress"
                  onPress={() => router.push('/(main)/progress')}
                >
                  <BarChart3
                    size={22}
                    color={Night.textMuted}
                  />
                </IconButton>
                <IconButton
                  label="Settings"
                  onPress={() => router.push('/(main)/settings')}
                >
                  <Settings
                    size={22}
                    color={Night.textMuted}
                  />
                </IconButton>
              </View>
            </View>

            <View
              style={styles.headline}
              accessible
              accessibilityRole="header"
              accessibilityLabel={`I haven't vaped in ${count}`}
            >
              <Text style={styles.kicker}>I haven&apos;t vaped in</Text>
              <Text
                style={[styles.big, TABULAR]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {count}
              </Text>
            </View>

            <View style={styles.bleed}>
              <CloudHero width={width} />
            </View>

            <View style={styles.rings}>
              <RingStat
                color={Night.mint}
                progress={hasSpend ? quit.saved / moneyTarget : 0}
                icon={
                  <PiggyBank
                    size={24}
                    color={Night.mint}
                  />
                }
                value={hasSpend ? formatMoney(quit.saved, quit.currency, locale) : '—'}
                label={hasSpend ? 'not spent' : 'add spend'}
                a11y={
                  hasSpend
                    ? `${formatMoney(quit.saved, quit.currency, locale)} not spent, next goal ${formatMoney(moneyTarget, quit.currency, locale)}`
                    : 'Money not spent: add your spend in Settings'
                }
              />
              <RingStat
                color={Night.pink}
                progress={cravingsBeaten / cravingTarget}
                icon={
                  <ShieldCheck
                    size={24}
                    color={Night.pink}
                  />
                }
                value={`${cravingsBeaten}`}
                suffix={`/${cravingTarget}`}
                label={cravingsBeaten === 1 ? 'craving beaten' : 'cravings beaten'}
                a11y={`${cravingsBeaten} cravings beaten, next badge at ${cravingTarget}`}
              />
              <RingStat
                color={Night.lilacStrong}
                progress={totalDays / dayTarget}
                icon={
                  <CalendarHeart
                    size={24}
                    color={Night.lilacStrong}
                  />
                }
                value={`${totalDays}`}
                suffix={`/${dayTarget}`}
                label={quit.slipDays > 0 ? 'days in total' : 'days strong'}
                a11y={`${totalDays} days vape-free in total, next milestone ${dayTarget} days`}
              />
            </View>

            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
                router.push('/(main)/sos')
              }}
              accessibilityRole="button"
              accessibilityLabel="I'm craving"
              accessibilityHint="Opens a 15 minute plan to ride out the craving"
              style={({ pressed }) => [styles.craving, pressed && styles.pressed]}
            >
              <Wind
                size={24}
                color={Night.onLilac}
                strokeWidth={2.4}
              />
              <Text style={styles.cravingText}>I&apos;m craving</Text>
            </Pressable>

            {upcoming ? (
              <View style={styles.glass}>
                <View style={styles.nextHead}>
                  <Text style={styles.glassLabel}>Next up</Text>
                  <Text style={styles.toGo}>
                    {formatStageTime(Math.max(0, upcoming.hours - runHours))} to go
                  </Text>
                </View>
                <Text style={styles.glassTitle}>{upcoming.title}</Text>
                <View style={styles.track}>
                  <LinearGradient
                    colors={[Night.lilacStrong, Night.pink]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.fill,
                      { width: `${Math.max(8, Math.min(100, progress * 100))}%` },
                    ]}
                  >
                    <View style={styles.knob} />
                  </LinearGradient>
                </View>
                <Text style={styles.pct}>{Math.floor(Math.min(1, progress) * 100)}% there</Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync().catch(() => {})
                router.push('/(main)/checkin')
              }}
              accessibilityRole="button"
              accessibilityLabel={`${todayCheckIn ? "Edit today's check-in" : 'Check in for today'}. Checked in on ${weekCount} of the last 7 days.`}
              style={({ pressed }) => [styles.glass, pressed && styles.pressed]}
            >
              <View style={styles.checkHead}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>
                    {todayCheckIn ? 'Checked in today' : 'How was today?'}
                  </Text>
                  <Text style={styles.rowText}>
                    {todayCheckIn
                      ? `Cravings ${CRAVING_BUCKETS.find((b) => b.id === todayCheckIn.cravings)?.label ?? '—'} · mood ${(MOODS.find((m) => m.id === todayCheckIn.mood)?.label ?? '—').toLowerCase()}`
                      : 'Ten seconds. It builds your chart.'}
                  </Text>
                </View>
                <ChevronRight
                  size={20}
                  color={Night.textFaint}
                />
              </View>
              <WeekStrip
                logs={logs}
                now={quit.now}
              />
            </Pressable>

            <StageCard
              stage={stage ?? upcoming}
              reached={Boolean(stage)}
              style={styles.glass}
              compact
            />

            <Pressable
              onPress={() => router.push('/(main)/slip')}
              style={styles.slip}
              accessibilityRole="button"
              accessibilityHint="Log a slip. Your earlier vape-free days still count."
            >
              <Text style={styles.slipText}>I slipped</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
      <LinearGradient
        colors={[Night.skyTop, 'rgba(13, 29, 73, 0)']}
        locations={[0.55, 1]}
        style={[styles.statusFade, { height: insets.top }]}
        pointerEvents="none"
      />
      <GateOverlay />
    </View>
  )
}

function RingStat({
  color,
  progress,
  icon,
  value,
  suffix,
  label,
  a11y,
}: {
  color: string
  progress: number
  icon: React.ReactNode
  value: string
  suffix?: string
  label: string
  a11y: string
}) {
  return (
    <View
      style={styles.ringStat}
      accessible
      accessibilityLabel={a11y}
    >
      <Ring
        progress={progress}
        color={color}
      >
        {icon}
      </Ring>
      <Text
        style={[styles.ringValue, TABULAR]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
        {suffix ? <Text style={styles.ringSuffix}>{suffix}</Text> : null}
      </Text>
      <Text
        style={styles.ringLabel}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </View>
  )
}

function IconButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Night.bottom },
  flex: { flex: 1 },
  statusFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  topActions: { flexDirection: 'row', gap: 4 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 48 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 201, 168, 0.14)',
    borderColor: 'rgba(255, 201, 168, 0.35)',
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillText: { ...Rounded, color: Night.peach, fontSize: 14, fontWeight: '700' },
  headline: { alignItems: 'center', marginTop: 14 },
  kicker: { ...Rounded, color: Night.textMuted, fontSize: 21, fontWeight: '700' },
  big: {
    ...Rounded,
    color: Night.text,
    fontSize: 68,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: -2,
  },
  bleed: { marginHorizontal: -20, marginTop: -6 },
  rings: {
    flexDirection: 'row',
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: 28,
    paddingVertical: 18,
    paddingHorizontal: 6,
    marginTop: -10,
  },
  ringStat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  ringValue: { ...Rounded, color: Night.text, fontSize: 20, fontWeight: '800', marginTop: 10 },
  ringSuffix: { color: Night.textFaint, fontSize: 15, fontWeight: '700' },
  ringLabel: { ...Rounded, color: Night.textMuted, fontSize: 13, fontWeight: '600', marginTop: 1 },
  glass: {
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: 28,
    padding: 18,
    marginTop: 14,
  },
  nextHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  glassLabel: {
    ...Rounded,
    color: Night.textFaint,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  toGo: {
    ...Rounded,
    color: Night.pink,
    fontSize: 13,
    fontWeight: '800',
    backgroundColor: 'rgba(255, 179, 209, 0.14)',
    borderRadius: Radius.pill,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  glassTitle: { ...Rounded, color: Night.text, fontSize: 20, fontWeight: '800', marginTop: 6 },
  track: {
    height: 16,
    borderRadius: 8,
    backgroundColor: Night.track,
    marginTop: 14,
    justifyContent: 'center',
  },
  fill: { height: '100%', borderRadius: 8, justifyContent: 'center', alignItems: 'flex-end' },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: -6,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: Night.pink,
    shadowColor: Night.pink,
    shadowOpacity: 0.8,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  pct: { ...Rounded, color: Night.textMuted, fontSize: 13, fontWeight: '700', marginTop: 10 },
  craving: {
    marginTop: 16,
    minHeight: 64,
    paddingVertical: 12,
    borderRadius: 32,
    backgroundColor: Night.lilac,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: Night.lilacStrong,
    shadowOpacity: 0.55,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
  },
  cravingText: { ...Rounded, color: Night.onLilac, fontSize: 20, fontWeight: '900' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  checkHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { ...Rounded, color: Night.text, fontSize: 17, fontWeight: '800' },
  rowText: { color: Night.textMuted, fontSize: 14, marginTop: 2 },
  slip: { alignSelf: 'center', marginTop: 24, padding: 12 },
  slipText: { ...Rounded, color: Night.textFaint, fontSize: 15, textDecorationLine: 'underline' },
})
