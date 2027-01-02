/**
 * Today: the home screen.
 *
 * Night-sky look (2026-11 remake), daily loop (2026-12, docs/PLAYBOOK_APPLIED.md
 * §2-3), top to bottom:
 * - "I haven't vaped in / 12 days". After a slip it leads with the total
 *   vape-free days and shows the current run smaller (F10).
 * - The breathing cloud under a sky the user fills: a star per closed day and
 *   per craving beaten.
 * - One quiet stat line: money not spent, cravings beaten.
 * - The Today card: commit, today's step, close the day.
 * - The stage card: the stage the user is in now and how far the next one is.
 * - "I'm craving" is pinned to the bottom edge, so it never needs a scroll.
 *
 * The paywall gate (mounted in the group layout) renders its blur here; this
 * is the one route a locked user may sit on.
 */
import { Glass } from '@/components/ui/Glass'
import { GateOverlay } from '@/components/GateOverlay'
import { CloudHero } from '@/components/today/CloudHero'
import { CravingDock } from '@/components/today/CravingDock'
import { StageCard } from '@/components/today/StageCard'
import { TodayCard } from '@/components/today/TodayCard'
import { PressableScale } from '@/components/ui/PressableScale'
import { Sky } from '@/components/ui/Sky'
import { useCountUp } from '@/hooks/useCountUp'
import { Night, Radius, Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { currentStage, formatStageTime, nextStage } from '@/constants/timeline'
import { useQuit } from '@/hooks/useQuit'
import { useLogsStore } from '@/store/logsStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useUserStore } from '@/store/userStore'
import { cloudStageIndex, starCounts, starField, todayCardState } from '@/utils/dailyLoop'
import { deviceLocale } from '@/utils/locale'
import {
  MS_PER_DAY,
  MS_PER_HOUR,
  formatMoney,
  freeHoursLeft,
  programDayMisleads,
  slipNote,
  splitDuration,
} from '@/utils/quit'
import { SkyLight } from '@/components/today/SkyLight'
import { AIR } from '@/constants/Air'
import { useDaylight } from '@/hooks/useDaylight'
import { useIsFocused } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { BarChart3, Gift, Settings } from 'lucide-react-native'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** "12 days", "5h 20m", "14 min". */
function formatSpan(ms: number): string {
  const { days, hours, minutes } = splitDuration(ms)
  if (days >= 1) return `${days} ${days === 1 ? 'day' : 'days'}`
  if (hours >= 1) return `${hours}h ${minutes}m`
  return `${minutes} min`
}

export default function Today() {
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const quit = useQuit()
  const logs = useLogsStore((s) => s.logs)
  const onboardedAt = useUserStore((s) => s.onboardedAt)
  const startedAt = useUserStore((s) => s.programStartedAt)
  const quitDate = useUserStore((s) => s.quitDate)
  const isLocked = usePaywallGateStore((s) => s.isLocked)
  const unlockedBy = usePaywallGateStore((s) => s.unlockedBy)
  /** The wall covers Today completely; the blurred lock does not. */
  const underWall = usePaywallGateStore((s) => s.isLocked && s.paywallPresented)
  const isFocused = useIsFocused()
  const light = useDaylight()
  const sky = AIR[light]
  /** Bumped by "I'm in": the cloud cheers. */
  const [cheerKey, setCheerKey] = useState(0)
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [dockHeight, setDockHeight] = useState(128)

  const runHours = quit.currentRunMs / MS_PER_HOUR
  const stage = currentStage(runHours)
  const upcoming = nextStage(runHours)

  // After any slip the total leads: being shown zero drives people out (F10).
  const totalFirst = quit.slipDays > 0
  const leadMs = totalFirst ? quit.totalVapeFreeMs : quit.currentRunMs
  const lead = formatSpan(leadMs)
  const note = slipNote(totalFirst ? quit.runStart : null, quit.now)
  const leadDays = splitDuration(leadMs).days
  const shownDays = useCountUp(leadDays, 1000)
  const shownLead =
    leadDays >= 1 ? `${Math.round(shownDays)} ${leadDays === 1 ? 'day' : 'days'}` : lead

  const cravingsBeaten = logs.filter((l) => l.entryType === 'cravingResisted').length
  // Hidden until there is at least one whole unit to show: "CZK 0.00 not spent"
  // on day 0 reads like a bill.
  const hasSpend = quit.weeklySpend > 0 && quit.saved >= 1
  const locale = deviceLocale()
  const shownSaved = useCountUp(quit.saved, 1100)
  const freeLeft = unlockedBy === 'freeWindow' ? freeHoursLeft(onboardedAt, quit.now) : 0

  const card = todayCardState({ logs, now: quit.now, startedAt })

  // The cloud's stage follows the total, which never goes down after a slip.
  const stageIndex = cloudStageIndex(quit.totalVapeFreeMs / MS_PER_DAY)

  // Stars: new ones fly in when Today is on screen (not under a sheet, not
  // behind the paywall blur), so the user sees the star their act earned.
  const counts = useMemo(() => starCounts(logs), [logs])
  const stars = useMemo(() => starField(counts), [counts])
  const [shownKeys, setShownKeys] = useState<string[]>(() => stars.map((s) => s.key))
  const [arriving, setArriving] = useState<string[]>([])
  const shownRef = useRef(shownKeys)
  const baselined = useRef(false)
  // In state, not read inline: zustand sets the loaded logs (a render) before
  // it marks the store hydrated, so the render alone can miss the moment.
  const [logsHydrated, setLogsHydrated] = useState(() => useLogsStore.persist.hasHydrated())
  useEffect(() => {
    if (logsHydrated) return
    if (useLogsStore.persist.hasHydrated()) {
      setLogsHydrated(true)
      return
    }
    return useLogsStore.persist.onFinishHydration(() => setLogsHydrated(true))
  }, [logsHydrated])
  useEffect(() => {
    const keys = stars.map((s) => s.key)
    // Stars loaded from storage on launch are already in the sky; only stars
    // earned after that fly in.
    if (!baselined.current) {
      if (logsHydrated) baselined.current = true
      shownRef.current = keys
      setShownKeys(keys)
      return
    }
    const known = new Set(shownRef.current)
    const fresh = keys.filter((k) => !known.has(k))
    const sameSize = keys.length === shownRef.current.length
    if (fresh.length === 0 && sameSize) return
    if (fresh.length > 0 && !isLocked && !isFocused) return // wait until it can be seen
    shownRef.current = keys
    setShownKeys(keys)
    setArriving(isLocked ? [] : fresh)
  }, [stars, isFocused, isLocked, logsHydrated])
  const visibleStars = useMemo(() => {
    const shown = new Set(shownKeys)
    return stars.filter((s) => shown.has(s.key))
  }, [stars, shownKeys])

  const statParts = [
    hasSpend ? `${formatMoney(shownSaved, quit.currency, locale)} not spent` : null,
    `${cravingsBeaten} ${cravingsBeaten === 1 ? 'craving' : 'cravings'} beaten`,
  ].filter(Boolean)
  const statA11y = [
    hasSpend ? `${formatMoney(quit.saved, quit.currency, locale)} not spent` : null,
    `${cravingsBeaten} ${cravingsBeaten === 1 ? 'craving' : 'cravings'} beaten`,
  ]
    .filter(Boolean)
    .join(', ')

  // Parallax: the headline drifts up and fades as the list scrolls.
  const scrollY = useSharedValue(0)
  /** A finger is on the list (not a flick coasting into the top). */
  const dragging = useSharedValue(false)
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y
    },
    onBeginDrag: () => {
      dragging.value = true
    },
    onEndDrag: () => {
      dragging.value = false
    },
  })
  const headlineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 140], [1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: scrollY.value > 0 ? scrollY.value * 0.45 : scrollY.value * 0.2 },
      {
        scale: interpolate(scrollY.value, [-120, 0, 140], [1.08, 1, 0.94], Extrapolation.CLAMP),
      },
    ],
  }))

  // Local development only: open one screen on launch (the simulator asks for
  // a tap on every deep link). Never set in a release build.
  useEffect(() => {
    const route = process.env.EXPO_PUBLIC_DEV_OPEN_ROUTE
    if (!__DEV__ || !route) return
    const timer = setTimeout(() => router.navigate(route as never), 1200)
    return () => clearTimeout(timer)
  }, [router])

  return (
    <View style={styles.safe}>
      <Sky
        open
        scrollY={scrollY}
        active={!underWall}
      />
      <View style={styles.flex}>
        <View
          style={styles.flex}
          accessibilityElementsHidden={isLocked}
          importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}
        >
          <Animated.ScrollView
            contentContainerStyle={[
              styles.scroll,
              { paddingTop: insets.top, paddingBottom: dockHeight + 20 },
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            <Animated.View
              entering={enter(0)}
              style={styles.topBar}
            >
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
                  onPress={() => router.navigate('/(main)/progress')}
                >
                  <BarChart3
                    size={22}
                    color={Night.text}
                  />
                </IconButton>
                <IconButton
                  label="Settings"
                  onPress={() => router.navigate('/(main)/settings')}
                >
                  <Settings
                    size={22}
                    color={Night.text}
                  />
                </IconButton>
              </View>
            </Animated.View>

            {/* Entrance on the outer view, scroll parallax on the inner one:
                both set opacity and transform. */}
            <Animated.View entering={enter(1)}>
              <Animated.View
                style={[styles.headline, headlineStyle]}
                accessible
                accessibilityRole="header"
                accessibilityLabel={
                  totalFirst
                    ? `${lead} vape-free in total. Current run: ${formatSpan(quit.currentRunMs)}${note ? `. ${note}` : ''}`
                    : `I haven't vaped in ${lead}`
                }
              >
                <SkyLight />
                <Text style={styles.kicker}>
                  {totalFirst ? 'Vape-free in total' : 'I haven’t vaped in'}
                </Text>
                <Text
                  style={[styles.big, TABULAR]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {shownLead}
                </Text>
                {totalFirst ? (
                  <Text style={[styles.run, TABULAR]}>
                    Current run: {formatSpan(quit.currentRunMs)}
                  </Text>
                ) : null}
                {note ? <Text style={styles.slipNote}>{note}</Text> : null}
              </Animated.View>
            </Animated.View>

            <Animated.View
              entering={FadeIn.duration(900)}
              style={[styles.bleed, totalFirst && styles.bleedUnderRun]}
            >
              <CloudHero
                width={width}
                scrollY={scrollY}
                stars={visibleStars}
                counts={counts}
                arriving={arriving}
                stageIndex={stageIndex}
                cheerKey={cheerKey}
                // It dozes at night; a tap or a star still wakes it for a moment.
                mood={light === 'night' ? 'sleepy' : 'calm'}
                active={!underWall}
                dragging={dragging}
              />
            </Animated.View>

            <Animated.View entering={enter(2)}>
              <View style={styles.statPill}>
                <Glass
                  radius={20}
                  dense
                />
                <Text
                  style={[styles.stat, TABULAR]}
                  accessibilityLabel={statA11y}
                >
                  {statParts.join('  ·  ')}
                </Text>
              </View>
            </Animated.View>

            <Animated.View entering={enter(3)}>
              <TodayCard
                state={card}
                logs={logs}
                now={quit.now}
                headStart={programDayMisleads(quitDate, startedAt)}
                disabled={isLocked}
                style={styles.todayCard}
                onCommit={() => setCheerKey((k) => k + 1)}
              />
            </Animated.View>

            <Animated.View entering={enter(4)}>
              <StageCard
                stage={stage ?? upcoming}
                reached={Boolean(stage)}
                next={
                  stage && upcoming
                    ? {
                        stage: upcoming,
                        in: formatStageTime(Math.max(0, upcoming.hours - runHours)),
                        progress: (runHours - stage.hours) / (upcoming.hours - stage.hours),
                      }
                    : undefined
                }
                style={styles.glass}
                compact
              />
            </Animated.View>

            <Pressable
              onPress={() => router.navigate('/(main)/slip')}
              style={styles.slip}
              accessibilityRole="button"
              accessibilityHint="Log a slip. Your earlier vape-free days still count."
            >
              <Text style={styles.slipText}>I slipped</Text>
            </Pressable>
          </Animated.ScrollView>
          <CravingDock
            active={!underWall}
            onPress={() => router.navigate('/(main)/sos')}
            bottomInset={insets.bottom}
            onHeight={setDockHeight}
          />
        </View>
      </View>
      <LinearGradient
        colors={[sky.open[0], `${sky.open[0]}00`]}
        locations={[0.55, 1]}
        style={[styles.statusFade, { height: insets.top }]}
        pointerEvents="none"
      />
      <GateOverlay />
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
  const styles = useStyles(makeStyles)
  return (
    <PressableScale
      onPress={onPress}
      haptic="light"
      scaleTo={0.85}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconButton}
    >
      {children}
    </PressableScale>
  )
}

/** Staggered spring entrance for the i-th block on the screen. */
function enter(i: number) {
  return FadeInDown.delay(80 + i * 70)
    .springify()
    .damping(18)
    .stiffness(170)
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1 },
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
    scroll: { paddingHorizontal: 20 },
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
    pillText: { ...Rounded, color: Night.text, fontSize: 14, fontWeight: '700' },
    headline: { alignItems: 'center', marginTop: 14 },
    kicker: { ...Rounded, color: Night.text, fontSize: 17, fontWeight: '700' },
    big: {
      ...Rounded,
      color: Night.text,
      fontSize: 46,
      fontWeight: '900',
      letterSpacing: -0.5,
      // Clear of the sun or moon beside it.
      maxWidth: 240,
    },
    run: {
      ...Rounded,
      color: Night.text,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },
    slipNote: { color: Night.text, fontSize: 14, marginTop: 4, textAlign: 'center' },
    bleed: { marginHorizontal: -20, marginTop: -6 },
    // The highest stars stay clear of the "Current run" line.
    bleedUnderRun: { marginTop: 8 },
    // It rests on the foot of the scene.
    statPill: {
      alignSelf: 'center',
      paddingHorizontal: 16,
      paddingVertical: 9,
      marginTop: -14,
    },
    stat: {
      ...Rounded,
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },
    todayCard: { marginTop: 18 },
    // Tucked over the edge between the two cards.
    glass: {
      marginTop: 14,
    },
    slip: { alignSelf: 'center', marginTop: 10, padding: 12 },
    slipText: {
      ...Rounded,
      color: colors.textMuted,
      fontSize: 15,
      textDecorationLine: 'underline',
    },
  })
