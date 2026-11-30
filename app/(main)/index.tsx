/**
 * Today: the home screen.
 *
 * Night-sky look (2026-11 remake): "I don't vape. / 12 days / and counting",
 * the breathing cloud, a glass stats card, progress to the next stage, the
 * "I'm craving" button, today's check-in, and the stage the user is in now.
 *
 * The paywall gate (mounted in the group layout) renders its blur here; this
 * is the one route a locked user may sit on.
 */
import { GateOverlay } from '@/components/GateOverlay'
import { StageCard } from '@/components/today/StageCard'
import { CloudHero } from '@/components/today/CloudHero'
import { Night, Radius, TABULAR } from '@/constants/Colors'
import { currentStage, formatStageTime, nextStage } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_BUCKETS, MOODS, useLogsStore } from '@/store/logsStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useUserStore } from '@/store/userStore'
import { checkInForDay } from '@/utils/checkins'
import { deviceLocale } from '@/utils/locale'
import { MS_PER_HOUR, formatMoney, freeHoursLeft, splitDuration } from '@/utils/quit'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { BarChart3, Check, ChevronRight, Settings, Wind } from 'lucide-react-native'
import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function Today() {
  const router = useRouter()
  const quit = useQuit()
  const logs = useLogsStore((s) => s.logs)
  const onboardedAt = useUserStore((s) => s.onboardedAt)
  const isLocked = usePaywallGateStore((s) => s.isLocked)
  const unlockedBy = usePaywallGateStore((s) => s.unlockedBy)

  const runHours = quit.currentRunMs / MS_PER_HOUR
  const { days, hours, minutes } = splitDuration(quit.currentRunMs)
  const stage = currentStage(runHours)
  const upcoming = nextStage(runHours)
  const from = stage?.hours ?? 0
  const progress = upcoming ? (runHours - from) / (upcoming.hours - from) : 1

  const hero =
    days >= 1
      ? { big: String(days), unit: days === 1 ? 'day' : 'days' }
      : {
          big: hours >= 1 ? `${hours}h` : `${minutes}m`,
          unit: hours >= 1 ? `${minutes}m` : '',
        }
  const cravingsBeaten = logs.filter((l) => l.entryType === 'cravingResisted').length
  const { width } = useWindowDimensions()

  const todayCheckIn = checkInForDay(logs, quit.now)
  const freeLeft = unlockedBy === 'freeWindow' ? freeHoursLeft(onboardedAt, quit.now) : 0
  const totalDays = Math.floor(quit.totalVapeFreeMs / (24 * MS_PER_HOUR))

  return (
    <View style={styles.safe}>
      <LinearGradient
        colors={[Night.skyTop, Night.sky, Night.skyLow, Night.ground, Night.bottom]}
        locations={[0, 0.22, 0.42, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView
        style={styles.flex}
        edges={['top']}
      >
        <View
          style={styles.flex}
          accessibilityElementsHidden={isLocked}
          importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}
        >
          <View style={styles.topBar}>
            {freeLeft > 0 ? (
              <View style={styles.pill}>
                <Text style={styles.pillText}>
                  Free for{' '}
                  {freeLeft > 24
                    ? `${Math.ceil(freeLeft / 24)} more days`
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

          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={styles.headline}
              accessible
              accessibilityLabel={`I don't vape. ${hero.big} ${hero.unit}, and counting.`}
            >
              <Text style={styles.kicker}>I don&apos;t vape.</Text>
              <Text style={[styles.big, TABULAR]}>
                {hero.big} {hero.unit}
              </Text>
              <Text style={styles.counting}>and counting</Text>
            </View>

            <View style={styles.bleed}>
              <CloudHero width={width} />
            </View>

            <View style={styles.statsCard}>
              <Stat
                value={
                  quit.weeklySpend > 0
                    ? formatMoney(quit.saved, quit.currency, deviceLocale())
                    : '—'
                }
                label={quit.weeklySpend > 0 ? 'not spent' : 'add spend in Settings'}
              />
              <View style={styles.divider} />
              <Stat
                value={String(cravingsBeaten)}
                label={cravingsBeaten === 1 ? 'craving beaten' : 'cravings beaten'}
              />
              <View style={styles.divider} />
              <Stat
                value={String(totalDays)}
                label={
                  quit.slipDays > 0 ? 'days in total' : totalDays === 1 ? 'full day' : 'full days'
                }
              />
            </View>

            {upcoming ? (
              <View style={styles.glass}>
                <Text style={styles.glassLabel}>Next</Text>
                <Text style={styles.glassTitle}>{upcoming.title}</Text>
                <View style={styles.track}>
                  <LinearGradient
                    colors={[Night.lilacStrong, Night.lilac]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.fill,
                      { width: `${Math.max(4, Math.min(100, progress * 100))}%` },
                    ]}
                  />
                </View>
                <View style={styles.trackLabels}>
                  <Text style={styles.trackLabel}>Now</Text>
                  <Text style={styles.trackLabel}>at {formatStageTime(upcoming.hours)}</Text>
                </View>
              </View>
            ) : null}

            <Pressable
              onPress={() => router.push('/(main)/sos')}
              accessibilityRole="button"
              accessibilityLabel="I'm craving"
              accessibilityHint="Opens a 15 minute plan to ride out the craving"
              style={({ pressed }) => [styles.craving, pressed && styles.pressed]}
            >
              <Wind
                size={22}
                color={Night.onLilac}
              />
              <Text style={styles.cravingText}>I&apos;m craving</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(main)/checkin')}
              accessibilityRole="button"
              accessibilityLabel={todayCheckIn ? "Edit today's check-in" : 'Check in for today'}
              style={({ pressed }) => [styles.glass, styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.dot, todayCheckIn ? styles.dotDone : null]}>
                {todayCheckIn ? (
                  <Check
                    size={16}
                    color={Night.onLilac}
                    strokeWidth={3}
                  />
                ) : null}
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>
                  {todayCheckIn ? 'Checked in today' : 'How was today?'}
                </Text>
                <Text style={styles.rowText}>
                  {todayCheckIn
                    ? `Cravings ${CRAVING_BUCKETS.find((b) => b.id === todayCheckIn.cravings)?.label ?? '—'} · Mood ${(MOODS.find((m) => m.id === todayCheckIn.mood)?.label ?? '—').toLowerCase()}`
                    : 'Ten seconds. It builds your cravings chart.'}
                </Text>
              </View>
              <ChevronRight
                size={20}
                color={Night.textFaint}
              />
            </Pressable>

            <StageCard
              stage={stage ?? upcoming}
              reached={Boolean(stage)}
              style={styles.glass}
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
      </SafeAreaView>
      <GateOverlay />
    </View>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text
        style={[styles.statValue, TABULAR]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  topActions: { flexDirection: 'row', gap: 4 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 48 },
  pill: {
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillText: { color: Night.lilac, fontSize: 13, fontWeight: '600' },
  headline: { alignItems: 'center', marginTop: 18 },
  kicker: { color: Night.textMuted, fontSize: 20, fontWeight: '700', letterSpacing: 0.2 },
  big: { color: Night.text, fontSize: 64, fontWeight: '800', letterSpacing: -1.5, marginTop: 2 },
  counting: { color: Night.lilacStrong, fontSize: 18, fontWeight: '600', marginTop: -2 },
  bleed: { marginHorizontal: -20, marginTop: 4 },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: 16,
    marginTop: -8,
  },
  divider: { width: 1, backgroundColor: Night.glassBorder, marginVertical: 4 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  statValue: { color: Night.text, fontSize: 22, fontWeight: '700' },
  statLabel: { color: Night.textMuted, fontSize: 13, marginTop: 2, textAlign: 'center' },
  glass: {
    backgroundColor: Night.glass,
    borderColor: Night.glassBorder,
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: 18,
    marginTop: 14,
  },
  glassLabel: {
    color: Night.textFaint,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  glassTitle: { color: Night.text, fontSize: 19, fontWeight: '700', marginTop: 4 },
  track: {
    height: 12,
    borderRadius: 6,
    backgroundColor: Night.track,
    marginTop: 14,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 6 },
  trackLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  trackLabel: { color: Night.textMuted, fontSize: 13, fontWeight: '600' },
  craving: {
    marginTop: 18,
    height: 60,
    borderRadius: 30,
    backgroundColor: Night.lilac,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: Night.lilacStrong,
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  cravingText: { color: Night.onLilac, fontSize: 19, fontWeight: '800' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.99 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: Night.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: Night.lilac, borderColor: Night.lilac },
  rowTitle: { color: Night.text, fontSize: 16, fontWeight: '700' },
  rowText: { color: Night.textMuted, fontSize: 14, marginTop: 2 },
  slip: { alignSelf: 'center', marginTop: 24, padding: 12 },
  slipText: { color: Night.textFaint, fontSize: 15, textDecorationLine: 'underline' },
})
