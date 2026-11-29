/**
 * Today: the home screen.
 *
 * Top to bottom: the vape-free clock for the current run inside the breathing
 * ring, money saved and total days, the "I'm craving" button, today's
 * check-in, and the timeline stage the user is in now, with its source.
 *
 * The paywall gate (mounted in the group layout) renders its blur here; this
 * is the one route a locked user may sit on.
 */
import { GateOverlay } from '@/components/GateOverlay'
import { BreathingRing } from '@/components/today/BreathingRing'
import { StageCard } from '@/components/today/StageCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Colors, Radius, TABULAR } from '@/constants/Colors'
import { currentStage, formatStageTime, nextStage } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_BUCKETS, MOODS, useLogsStore } from '@/store/logsStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useUserStore } from '@/store/userStore'
import { checkInForDay } from '@/utils/checkins'
import { deviceLocale } from '@/utils/locale'
import { MS_PER_HOUR, formatMoney, freeHoursLeft, splitDuration } from '@/utils/quit'
import { useRouter } from 'expo-router'
import { BarChart3, Settings, Wind } from 'lucide-react-native'
import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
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
      ? { big: String(days), caption: days === 1 ? 'day vape-free' : 'days vape-free' }
      : { big: hours >= 1 ? `${hours}h ${minutes}m` : `${minutes}m`, caption: 'vape-free' }
  const heroSub = days >= 1 ? `+ ${hours}h ${minutes}m` : undefined

  const todayCheckIn = checkInForDay(logs, quit.now)
  const freeLeft = unlockedBy === 'freeWindow' ? freeHoursLeft(onboardedAt, quit.now) : 0
  const totalDays = Math.floor(quit.totalVapeFreeMs / (24 * MS_PER_HOUR))

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['top']}
    >
      <View
        style={styles.flex}
        accessibilityElementsHidden={isLocked}
        importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.topBar}>
          <Text style={styles.brand}>I Don&apos;t Vape</Text>
          <View style={styles.topActions}>
            <IconButton
              label="Progress"
              onPress={() => router.push('/(main)/progress')}
            >
              <BarChart3
                size={22}
                color={Colors.textMuted}
              />
            </IconButton>
            <IconButton
              label="Settings"
              onPress={() => router.push('/(main)/settings')}
            >
              <Settings
                size={22}
                color={Colors.textMuted}
              />
            </IconButton>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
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
          ) : null}

          <View style={styles.hero}>
            <BreathingRing
              progress={progress}
              big={hero.big}
              caption={hero.caption}
              sub={heroSub}
            />
            {upcoming ? (
              <Text style={styles.next}>
                At {formatStageTime(upcoming.hours)}: {upcoming.title.toLowerCase()}
              </Text>
            ) : null}
          </View>

          <View style={styles.stats}>
            <Stat
              value={
                quit.weeklySpend > 0 ? formatMoney(quit.saved, quit.currency, deviceLocale()) : '—'
              }
              label={quit.weeklySpend > 0 ? 'not spent on vapes' : 'add your spend in Settings'}
            />
            <Stat
              value={String(totalDays)}
              label={
                quit.slipDays > 0
                  ? 'total vape-free days'
                  : totalDays === 1
                    ? 'full day'
                    : 'full days'
              }
            />
          </View>

          <Button
            title="I'm craving"
            size="lg"
            onPress={() => router.push('/(main)/sos')}
            icon={
              <Wind
                size={22}
                color={Colors.onAccent}
              />
            }
            accessibilityHint="Opens a 15 minute plan to ride out the craving"
            style={styles.craving}
          />

          <Card
            label="Today"
            style={styles.card}
          >
            {todayCheckIn ? (
              <Pressable
                onPress={() => router.push('/(main)/checkin')}
                accessibilityRole="button"
                accessibilityLabel="Edit today's check-in"
              >
                <Text style={styles.checkedTitle}>Checked in</Text>
                <Text style={styles.checkedText}>
                  Cravings:{' '}
                  {CRAVING_BUCKETS.find((b) => b.id === todayCheckIn.cravings)?.label ?? '—'}
                  {'   ·   '}
                  Mood: {MOODS.find((m) => m.id === todayCheckIn.mood)?.label ?? '—'}
                </Text>
              </Pressable>
            ) : (
              <>
                <Text style={styles.cardTitle}>How was today?</Text>
                <Text style={styles.cardText}>Ten seconds. It builds your cravings chart.</Text>
                <Button
                  title="Check in"
                  variant="secondary"
                  onPress={() => router.push('/(main)/checkin')}
                  style={styles.cardButton}
                />
              </>
            )}
          </Card>

          <StageCard
            stage={stage ?? upcoming}
            reached={Boolean(stage)}
            style={styles.card}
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
      <GateOverlay />
    </SafeAreaView>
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
  safe: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  brand: { color: Colors.text, fontSize: 17, fontWeight: '700' },
  topActions: { flexDirection: 'row', gap: 4 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  pill: {
    alignSelf: 'center',
    backgroundColor: Colors.accentDim,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 4,
  },
  pillText: { color: Colors.accent, fontSize: 13, fontWeight: '600' },
  hero: { alignItems: 'center', marginTop: 20 },
  next: { color: Colors.textFaint, fontSize: 14, marginTop: 16, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 12, marginTop: 28 },
  stat: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  statValue: { color: Colors.text, fontSize: 26, fontWeight: '700' },
  statLabel: { color: Colors.textFaint, fontSize: 13, marginTop: 4 },
  craving: { marginTop: 16 },
  card: { marginTop: 16 },
  cardTitle: { color: Colors.text, fontSize: 19, fontWeight: '600' },
  cardText: { color: Colors.textMuted, fontSize: 15, marginTop: 4 },
  cardButton: { marginTop: 14 },
  checkedTitle: { color: Colors.accent, fontSize: 17, fontWeight: '600' },
  checkedText: { color: Colors.textMuted, fontSize: 15, marginTop: 6 },
  slip: { alignSelf: 'center', marginTop: 28, padding: 12 },
  slipText: { color: Colors.textFaint, fontSize: 15, textDecorationLine: 'underline' },
})
