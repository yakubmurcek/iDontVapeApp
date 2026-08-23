/**
 * Dashboard - Main screen with Bio-Twin and stats
 */

import { BioTwinScene } from '@/components/BioTwin/BioTwinScene'
import { MilestoneCelebration } from '@/components/Celebration/MilestoneCelebration'
import { HealthMetricCard } from '@/components/Dashboard/HealthMetricCard'
import { InsightsCard } from '@/components/Dashboard/InsightsCard'
import { MilestoneCard } from '@/components/Dashboard/MilestoneCard'
import { QuitFundCard } from '@/components/Dashboard/QuitFundCard'
import { SystemAnnotation } from '@/components/Dashboard/SystemAnnotation'
import { Button } from '@/components/ui/Button'
import { GlowText } from '@/components/ui/GlowText'
import { Colors } from '@/constants/Colors'
import { useGateRecoveryActions } from '@/hooks/usePaywallGate'
import { useTrackedPlacement } from '@/hooks/useTrackedPlacement'
import { RecoveryMilestone } from '@/constants/milestones'
import { PAYWALL_PLACEMENTS } from '@/constants/paywallPlacements'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useScanStore } from '@/store/scanStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { entitlementsToStatus } from '@/utils/paywallGate'
import { refreshWidget } from '@/utils/widgetData'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { Href, useRouter } from 'expo-router'
import { useUser } from 'expo-superwall'
import {
  Activity,
  AlertTriangle,
  Brain,
  Clock,
  List,
  Settings,
  Share2,
  ShieldAlert,
  Snowflake,
  Wind,
} from 'lucide-react-native'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  AppState,
  AppStateStatus,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'

// Parallax constants
const PARALLAX_FACTOR = 0.3
const PARALLAX_SCROLL_DISTANCE = 300

export default function Dashboard() {
  const router = useRouter()

  // Superwall paywall placement (mid-session day-3 campaign trigger)
  const { registerPlacement } = useTrackedPlacement({
    onError: (err) => {
      if (__DEV__) console.error('Paywall Error:', err)
    },
    onPresent: (info) => {
      if (__DEV__) console.log('Paywall Presented:', info)
    },
    onDismiss: (info, result) => {
      if (__DEV__) console.log('Paywall Dismissed:', info, 'Result:', result)
    },
  })

  // The hard entry gate itself lives in `app/(main)/_layout.tsx` so it covers
  // every route in the group, not just this screen. Here we only render its
  // locked state: the blur overlay over the user's real Bio-Twin result.
  const isLocked = usePaywallGateStore((state) => state.isLocked)
  const gateTimedOut = usePaywallGateStore((state) => state.gateTimedOut)
  const { retry: handleGateRetry, restore: handleGateRestore } = useGateRecoveryActions()

  // Restore runs a real StoreKit round trip; without an in-flight flag that
  // latency reads as a dead button and gets tapped repeatedly.
  const [restoring, setRestoring] = useState(false)
  const { getEntitlements, setSubscriptionStatus } = useUser()

  const handleRestorePress = useCallback(async () => {
    if (restoring) return
    setRestoring(true)
    try {
      const result = await handleGateRestore()
      // restore() resolves null when the SDK call threw or Superwall itself
      // reported "failed" (its bridge resolves instead of rejecting); say so
      // instead of dropping back into what still looks like a broken button.
      if (!result) {
        Alert.alert(
          'Restore failed',
          "We couldn't verify your purchases. Check your connection and try again.",
        )
        return
      }
      // restored=true only means StoreKit finished its round trip. The store's
      // subscriptionStatus moves on its own native event or the retry()-driven
      // sync, neither guaranteed to have landed yet, so reading that snapshot
      // raced and told paying users "no purchases found". Re-query instead —
      // same pattern grantAccess uses: classify fresh entitlements, write an
      // ACTIVE result back so the gate converges now, and report nothing-found
      // only when the re-read really comes up empty.
      const status = entitlementsToStatus(await getEntitlements())
      if (status.status === 'ACTIVE') {
        await setSubscriptionStatus(status)
      } else {
        Alert.alert('No purchases found', "There's nothing to restore on this Apple ID.")
      }
    } catch (err) {
      // restore() catches internally, but anything that still throws here must
      // not surface as an unhandled rejection the user never hears about.
      if (__DEV__) console.warn('[dashboard] restore threw:', err)
      Alert.alert(
        'Restore failed',
        "We couldn't verify your purchases. Check your connection and try again.",
      )
    } finally {
      setRestoring(false)
    }
  }, [restoring, handleGateRestore, getEntitlements, setSubscriptionStatus])

  // Subscribe to user store
  const getFormattedTimeSinceQuit = useUserStore((state) => state.getFormattedTimeSinceQuit)
  const getSystemIntegrity = useUserStore((state) => state.getSystemIntegrity)
  const getMoneySaved = useUserStore((state) => state.getMoneySaved)
  const getCurrentMilestone = useUserStore((state) => state.getCurrentMilestone)
  const getHoursSinceQuit = useUserStore((state) => state.getHoursSinceQuit)
  const getLungRecovery = useUserStore((state) => state.getLungRecovery)
  const getHeartRecovery = useUserStore((state) => state.getHeartRecovery)
  const getOxygenEfficiency = useUserStore((state) => state.getOxygenEfficiency)
  const getToxinClearance = useUserStore((state) => state.getToxinClearance)
  const getNeuralReset = useUserStore((state) => state.getNeuralReset)
  const getNewlyAchievedMilestones = useUserStore((state) => state.getNewlyAchievedMilestones)
  const markMilestoneCelebrated = useUserStore((state) => state.markMilestoneCelebrated)
  const lastVapeDate = useUserStore((state) => state.lastVapeDate)

  // Scan store
  const hasScanAvailableToday = useScanStore((state) => state.hasScanAvailableToday)
  const scanStreak = useScanStore((state) => state.scanStreak)
  const streakFreezes = useScanStore((state) => state.streakFreezes)

  // Scan availability reads persisted state ('daily-scans'). Pre-hydration
  // lastScanLocalDate is null, which reads as "never scanned", so the banner
  // would flash on a day the user already used. Same hydration dance as
  // app/index.tsx: seed from hasHydrated() (warm path) and subscribe for cold.
  const [scanHydrated, setScanHydrated] = useState(useScanStore.persist.hasHydrated())
  useEffect(() => {
    const unsubscribe = useScanStore.persist.onFinishHydration(() => {
      setScanHydrated(true)
    })
    if (useScanStore.persist.hasHydrated()) {
      setScanHydrated(true)
    }
    return unsubscribe
  }, [])

  // Settings store (paywall rate limiting)
  const canShowPaywallToday = useSettingsStore((state) => state.canShowPaywallToday)
  const recordPaywallShown = useSettingsStore((state) => state.recordPaywallShown)
  const getDaysSinceQuit = useUserStore((state) => state.getDaysSinceQuit)

  // Milestone celebration state
  const [celebratingMilestone, setCelebratingMilestone] = useState<RecoveryMilestone | null>(null)
  const [pendingCelebrations, setPendingCelebrations] = useState<RecoveryMilestone[]>([])

  // Force re-render every minute to update time-based computed values
  // (display format is DDd HHh MMm, so per-minute updates are sufficient)
  const [tick, setTick] = useState(0)
  const appState = useRef<AppStateStatus>(AppState.currentState)
  useEffect(() => {
    const interval = setInterval(() => setTick((t: number) => t + 1), 60000)
    return () => clearInterval(interval)
  }, [])
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        setTick((t: number) => t + 1)
      }
      appState.current = nextState
    })

    return () => subscription.remove()
  }, [])

  // Smart paywall: show on dashboard load only after day 3 (user has invested time).
  // Record "shown for today" BEFORE the timer so a fast remount (navigate away and
  // back within 3s) can't schedule two placements — the second mount sees the gate
  // closed. We accept that a user who bounces off in <3s just misses today's paywall.
  //
  // Depends on `tick` so a user who keeps the dashboard open across the day 2 → 3
  // transition still sees the placement on the next minute tick. canShowPaywallToday()
  // and recordPaywallShown() make subsequent ticks idempotent within the same day.
  //
  // Never while locked: a lapsed subscriber (the only way to be both locked and
  // 3+ days clean) would otherwise get this soft wall racing the hard gate's
  // wall — two paywalls fighting over the same screen, and a wasted
  // "shown today" slot burned behind the gate.
  useEffect(() => {
    if (isLocked) return
    const daysSinceQuit = getDaysSinceQuit()
    if (daysSinceQuit >= 3 && canShowPaywallToday()) {
      recordPaywallShown()
      const timer = setTimeout(() => {
        void registerPlacement({
          placement: PAYWALL_PLACEMENTS.campaignTrigger,
          // Health-derived numbers stay out of Superwall (no consent gate
          // there); they still reach PostHog as funnel dimensions.
          analyticsParams: {
            days_clean: daysSinceQuit,
            money_saved: Math.round(getMoneySaved() * 100) / 100,
            streak: scanStreak,
          },
          trigger: 'dashboard_day3',
        })
      }, 3000)
      return () => clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, isLocked])

  // Check for newly achieved milestones. Depend on `tick` so that a milestone
  // rolling over while the dashboard stays open still fires a celebration.
  // Never while locked: the celebration is an RN Modal on its own native layer,
  // so it would sit above the gate's blur, and its dismissal fires a paywall
  // placement behind the lock. Queued milestones fire right after unlock.
  useEffect(() => {
    if (isLocked || celebratingMilestone) return
    const newMilestones = getNewlyAchievedMilestones()
    if (newMilestones.length > 0) {
      setPendingCelebrations(newMilestones)
      setCelebratingMilestone(newMilestones[0])
      // Fire one milestone_reached per newly-unlocked milestone in the batch
      // (back-to-back milestones can stack on first scan after time jump).
      for (const m of newMilestones) {
        track(ANALYTICS_EVENTS.milestoneReached, {
          milestone_id: m.id,
          related_organ: m.relatedOrgan,
          hours_required: m.hoursRequired,
        })
      }
    }
  }, [tick, isLocked, celebratingMilestone, getNewlyAchievedMilestones])

  // Keep widget payload fresh whenever the dashboard is visited or time ticks.
  // No-op until native widgets are wired (see utils/widgetData.ts).
  useEffect(() => {
    void refreshWidget()
  }, [tick])

  const handleCelebrationDismiss = useCallback(() => {
    if (celebratingMilestone) {
      markMilestoneCelebrated(celebratingMilestone.id)
    }

    // Show next pending celebration or close
    const remaining = pendingCelebrations.slice(1)
    if (remaining.length > 0) {
      setPendingCelebrations(remaining)
      setCelebratingMilestone(remaining[0])
    } else {
      setPendingCelebrations([])
      setCelebratingMilestone(null)
      // Earned-context paywall fires once at the end of the celebration queue.
      // Firing on every dismissal would stack N paywalls on a binge-open user
      // (e.g. someone who returns after a long absence with several milestones
      // earned at once) — that lands as upsell-spam during a vulnerable moment.
      // Belt and braces for the lock: even if a celebration somehow fired while
      // locked, its dismissal must not present (and bill the cap) behind it.
      if (!isLocked) {
        void registerPlacement({
          placement: PAYWALL_PLACEMENTS.campaignTrigger,
          // Deliberately kept in Superwall params: the live day-3/milestone campaign targets on it, and it is a milestone id string, not health data.
          params: celebratingMilestone ? { milestone_id: celebratingMilestone.id } : undefined,
          trigger: 'milestone_dismiss',
        })
        recordPaywallShown()
      }
    }
  }, [
    celebratingMilestone,
    pendingCelebrations,
    markMilestoneCelebrated,
    registerPlacement,
    recordPaywallShown,
    isLocked,
  ])

  // Get computed values
  const formattedTime = getFormattedTimeSinceQuit()
  const systemIntegrity = getSystemIntegrity()
  const moneySaved = getMoneySaved()
  const milestone = getCurrentMilestone()
  const hoursSinceQuit = getHoursSinceQuit()
  const lungRecovery = getLungRecovery()
  const heartRecovery = getHeartRecovery()
  const oxygenEfficiency = getOxygenEfficiency()
  const toxinClearance = getToxinClearance()
  const neuralReset = getNeuralReset()

  // Day 0 shows BASELINE, not a number: calculateOxygenEfficiency seeds 0.7
  // before any time has passed, and rendering that seed as a live percentage
  // presents a measurement that was never taken.
  const oxygenValue = hoursSinceQuit <= 0 ? 'BASELINE' : `${Math.round(oxygenEfficiency * 100)}%`

  // Read by tick so the damage wash decays as time passes without us
  // explicitly re-subscribing. Null when no relapse has been recorded.
  void tick
  const relapseHoursAgo = lastVapeDate
    ? (Date.now() - new Date(lastVapeDate).getTime()) / (1000 * 60 * 60)
    : null

  const handleOrganPress = useCallback(
    (organ: 'lungs' | 'heart' | 'bloodVessels') => {
      router.push(`/(main)/organ/${organ}` as Href)
    },
    [router],
  )

  // Stable per-organ handlers so the memoized SystemAnnotation isn't re-rendered
  // on every minute-tick by a fresh inline arrow.
  const handleLungsPress = useCallback(() => handleOrganPress('lungs'), [handleOrganPress])
  const handleHeartPress = useCallback(() => handleOrganPress('heart'), [handleOrganPress])

  // Share my progress — text-only share (no view-shot dep, works in managed
  // Expo). Deliberately written as something a user would actually send: short,
  // concrete numbers, no corporate branding. We include a referral-ish line
  // only if there's real progress to share (≥1 day); before that it reads
  // tryhard.
  const handleShare = useCallback(async () => {
    const days = getDaysSinceQuit()
    const money = Math.round(getMoneySaved())
    const streak = scanStreak

    track(ANALYTICS_EVENTS.shareProgressTapped, {
      days_clean: days,
      money_saved: money,
      streak,
    })

    const parts: string[] = []
    if (days >= 1) {
      parts.push(`${days} day${days === 1 ? '' : 's'} without vaping.`)
    } else {
      parts.push(`Day 1 — I'm done vaping.`)
    }
    if (money > 0) parts.push(`$${money} saved.`)
    if (streak >= 2) parts.push(`${streak}-day check-in streak.`)
    parts.push(`One breath at a time.`)

    const message = parts.join(' ')

    try {
      await Share.share({ message })
    } catch (err) {
      if (__DEV__) console.error('[share] failed:', err)
    }
  }, [getDaysSinceQuit, getMoneySaved, scanStreak])

  // Hidden gesture: long-pressing the days-clean number opens the slip path.
  // Surfacing it prominently teaches users the path of least resistance, but
  // a user who needs it knows where to find it. Behavioral research strongly
  // favors graceful relapse handling over punishing streak resets.
  const handleTimeLongPress = useCallback(() => {
    Alert.alert(
      'Did something happen?',
      'Slipping is part of quitting. Logging it keeps your insights honest and turns a setback into data.',
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'I had a slip',
          onPress: () => router.push('/(main)/relapse' as Href),
        },
      ],
    )
  }, [router])

  const scanAvailable = scanHydrated && hasScanAvailableToday()

  // Parallax scroll tracking
  const scrollY = useSharedValue(0)
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y
    },
  })

  const organParallaxStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: scrollY.value * PARALLAX_FACTOR },
      {
        scale: interpolate(
          scrollY.value,
          [0, PARALLAX_SCROLL_DISTANCE],
          [1, 0.92],
          Extrapolation.CLAMP,
        ),
      },
    ],
    opacity: interpolate(scrollY.value, [0, PARALLAX_SCROLL_DISTANCE], [1, 0], Extrapolation.CLAMP),
  }))

  return (
    <SafeAreaView style={styles.container}>
      {/* Everything the lock is meant to withhold lives inside this wrapper, so
          the a11y props below hide the DASHBOARD from VoiceOver/TalkBack while
          locked. Putting them on the overlay instead (as this first shipped)
          did the opposite: it hid the overlay's own retry/restore buttons and
          left these cards focusable — and an assistive-tech activation invokes
          onPress directly rather than dispatching a touch the overlay could
          absorb, so the wall was walkable with a screen reader on. */}
      <View
        style={styles.contentWrap}
        accessibilityElementsHidden={isLocked}
        importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}
      >
        {/* Milestone Celebration Modal */}
        <MilestoneCelebration
          milestone={celebratingMilestone}
          onDismiss={handleCelebrationDismiss}
        />

        <Animated.ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onScroll={scrollHandler}
          scrollEventThrottle={16}
        >
          {/* Organ Section — parallax: scrolls slower, fades */}
          <Animated.View style={organParallaxStyle}>
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity
                onPress={() => router.push('/(main)/settings' as Href)}
                style={styles.settingsButton}
                accessibilityRole="button"
                accessibilityLabel="Settings"
                hitSlop={8}
              >
                <Settings
                  size={20}
                  color={Colors.subtleText}
                />
              </TouchableOpacity>

              <GlowText size="sm">PULMONARY SYSTEM RECOVERY</GlowText>

              {/* Time since quit — long-press opens the slip path. */}
              <TouchableOpacity
                onLongPress={handleTimeLongPress}
                delayLongPress={600}
                style={styles.timeContainer}
                accessibilityRole="button"
                accessibilityLabel="Time since quit. Long-press to log a slip."
              >
                <Clock
                  size={16}
                  color={Colors.dataBlue}
                />
                <Text style={styles.timeText}>{formattedTime}</Text>
              </TouchableOpacity>
            </View>

            {/* Bio-Twin Scene */}
            <View style={styles.bioTwinContainer}>
              <BioTwinScene
                recoveryProgress={systemIntegrity}
                height={320}
                onOrganPress={handleOrganPress}
                visualMode="hologram"
                showFrame={false}
                animateFrame={false}
                relapseHoursAgo={relapseHoursAgo}
              />

              {/* Lung Recovery Annotation */}
              <SystemAnnotation
                score={lungRecovery}
                label="LUNG RECOVERY"
                size={65}
                position="right"
                style={styles.lungAnnotation}
                onPress={handleLungsPress}
              />

              {/* Heart Recovery Annotation */}
              <SystemAnnotation
                score={heartRecovery}
                label="HEART RECOVERY"
                size={65}
                position="left"
                style={styles.heartAnnotation}
                onPress={handleHeartPress}
              />
            </View>
          </Animated.View>

          {/* Fade gradient — smooth transition from organ section to content */}
          <LinearGradient
            colors={['transparent', Colors.spaceCharcoal]}
            style={styles.contentFade}
          />

          {/* Content Card — slides over the organ section */}
          <View style={styles.contentCard}>
            {/* Stats Section */}
            <View style={styles.statsSection}>
              {/* Milestone Card */}
              <MilestoneCard
                nextMilestone={milestone.next}
                progress={milestone.progress}
                hoursSinceQuit={hoursSinceQuit}
              />

              {/* Quit Fund — visceral money with goal progress */}
              <QuitFundCard moneySaved={moneySaved} />

              {/* Pattern Insights — free headline + paywalled rest */}
              <InsightsCard />

              {/* Health Metrics Section */}
              <View style={styles.metricsContainer}>
                <HealthMetricCard
                  label="Oxygen Efficiency"
                  value={oxygenValue}
                  subValue={
                    hoursSinceQuit <= 0
                      ? 'Baseline reading. Improvements show within days.'
                      : oxygenEfficiency >= 1
                        ? 'Optimal oxygen uptake restored.'
                        : 'Improving daily. Exercise may feel easier.'
                  }
                  progress={oxygenEfficiency}
                  type="bar"
                  icon={
                    <Wind
                      size={18}
                      color={Colors.neonCyan}
                    />
                  }
                  citationKey="oxygenEfficiency"
                />

                <HealthMetricCard
                  label="Toxin Clearance"
                  value={toxinClearance >= 1 ? 'CLEARED' : 'PURGING...'}
                  subValue={
                    toxinClearance >= 1
                      ? 'Carbon monoxide eliminated from blood.'
                      : 'CO levels dropping. Blood oxygen rising.'
                  }
                  progress={toxinClearance}
                  type="badge"
                  icon={
                    <ShieldAlert
                      size={18}
                      color={Colors.damageOrange}
                    />
                  }
                  citationKey="toxinClearance"
                />

                <HealthMetricCard
                  label="Neural Reset"
                  value={`${Math.round(neuralReset * 100)}%`}
                  subValue="Dopamine receptors normalizing."
                  progress={neuralReset}
                  type="progress"
                  icon={
                    <Brain
                      size={18}
                      color={Colors.dataBlue}
                    />
                  }
                  citationKey="neuralReset"
                />
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              {scanAvailable && (
                <TouchableOpacity
                  style={styles.scanBannerReachable}
                  onPress={() => router.push('/(main)/scan' as Href)}
                >
                  <LinearGradient
                    colors={['rgba(10, 35, 44, 0.9)', 'rgba(8, 25, 33, 0.9)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.scanBannerGradient}
                  >
                    <View style={styles.scanBannerLeft}>
                      <Activity
                        size={15}
                        color={Colors.neonCyan}
                      />
                      <View style={styles.scanBannerTextWrap}>
                        <View style={styles.scanBannerTitleRow}>
                          <Text style={styles.scanBannerText}>Daily Scan Ready</Text>
                          {scanStreak > 0 && (
                            <View style={styles.streakBadge}>
                              <Text style={styles.streakText}>{scanStreak}</Text>
                            </View>
                          )}
                          {streakFreezes > 0 && (
                            <View style={styles.freezeBadge}>
                              <Snowflake
                                size={10}
                                color="#000"
                                strokeWidth={3}
                              />
                              <Text style={styles.freezeText}>{streakFreezes}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.scanBannerSubtext}>
                          Check today&apos;s recovery changes
                        </Text>
                      </View>
                    </View>
                    <View style={styles.scanBannerAction}>
                      <Text style={styles.scanBannerActionText}>Run</Text>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              )}

              <View style={styles.sosButtonContainer}>
                <LinearGradient
                  colors={[Colors.cautionAmber, Colors.damageOrange]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.sosButton}
                >
                  <Button
                    title="SOS / CRAVING"
                    onPress={() => router.push('/(main)/sos')}
                    variant="ghost"
                    icon={
                      <AlertTriangle
                        size={20}
                        color="#000"
                        strokeWidth={2.5}
                      />
                    }
                    style={styles.sosButtonInner}
                    textStyle={styles.sosButtonText}
                  />
                </LinearGradient>
                {/* Glow effect under SOS button */}
                <View style={styles.sosGlow} />
              </View>

              <View style={styles.logsButtonContainer}>
                <Button
                  title="Daily Logs"
                  onPress={() => router.push('/(main)/logs')}
                  variant="secondary"
                  icon={
                    <List
                      size={20}
                      color={Colors.white}
                    />
                  }
                  style={styles.logsButton}
                />
              </View>

              {/* Share my progress — low-key link-level button. Organic word-of-
                mouth is our cheapest acquisition channel; surface it once the
                user has a streak or clean days to show off, without nagging. */}
              <TouchableOpacity
                onPress={handleShare}
                style={styles.shareButton}
                accessibilityRole="button"
                accessibilityLabel="Share my progress"
              >
                <Share2
                  size={14}
                  color={Colors.subtleText}
                />
                <Text style={styles.shareButtonText}>Share my progress</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.disclaimer}>
              General wellness information only — not medical advice. Consult your doctor before
              making health decisions.
            </Text>
          </View>
        </Animated.ScrollView>
      </View>

      {/* Post-onboarding lock: a full-screen real blur (expo-blur) that blocks
          all interaction with the dashboard underneath until the gate in
          `(main)/_layout.tsx` unlocks. The user can still make out their real
          Bio-Twin result through the blur ("this is mine") but can't touch it —
          the hard gate. Rendered last so it sits above the scroll content; the
          BlurView absorbs touches by default (pointerEvents="auto"). A faint
          scrim on top of the blur keeps the spinner legible.

          NOTE: no a11y-hiding props here — they belong on the content wrapper
          above. The overlay's own controls must stay reachable. */}
      {isLocked && (
        <BlurView
          intensity={48}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={styles.lockOverlay}
        >
          {gateTimedOut ? (
            <View style={styles.lockErrorWrap}>
              <Text style={styles.lockErrorText}>
                Unable to verify your subscription. Check your connection and try again.
              </Text>
              <TouchableOpacity
                onPress={handleGateRetry}
                style={styles.lockRetryButton}
                accessibilityRole="button"
                accessibilityLabel="Try again"
              >
                <Text style={styles.lockRetryText}>Try Again</Text>
              </TouchableOpacity>
              {/* Apple requires a restore path, and a subscriber whose status
                  won't resolve (offline fresh install) has no other way back
                  in — retry alone can't help if the receipt was never synced. */}
              <TouchableOpacity
                onPress={() => void handleRestorePress()}
                disabled={restoring}
                style={[styles.lockRestoreButton, restoring && styles.lockRestoreButtonDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Restore purchases"
              >
                <Text style={styles.lockRestoreText}>Restore Purchases</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ActivityIndicator
              size="small"
              color={Colors.neonCyan}
            />
          )}
        </BlurView>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090B10',
  },
  contentWrap: {
    flex: 1,
  },
  lockOverlay: {
    ...StyleSheet.absoluteFillObject,
    // Faint scrim over the blur — deepens the dim and keeps the spinner legible
    // without fully hiding the Bio-Twin result behind it.
    backgroundColor: 'rgba(9, 11, 16, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  lockErrorWrap: {
    alignItems: 'center',
    paddingHorizontal: 40,
    gap: 20,
  },
  lockErrorText: {
    fontSize: 14,
    lineHeight: 21,
    color: Colors.white,
    textAlign: 'center',
    opacity: 0.85,
  },
  lockRetryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.4)',
  },
  lockRetryText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.neonCyan,
    letterSpacing: 0.5,
  },
  lockRestoreButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  lockRestoreButtonDisabled: {
    opacity: 0.4,
  },
  lockRestoreText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.subtleText,
    letterSpacing: 0.3,
    textDecorationLine: 'underline',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  scanBanner: {
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 6,
  },
  scanBannerReachable: {
    width: '100%',
    marginBottom: 4,
  },
  scanBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.16)',
  },
  scanBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  scanBannerTextWrap: {
    flexShrink: 1,
  },
  scanBannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scanBannerText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.neonCyan,
    letterSpacing: 0.3,
  },
  scanBannerSubtext: {
    marginTop: 1,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.62)',
  },
  streakBadge: {
    backgroundColor: Colors.neonCyan,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#000',
  },
  freezeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#A8DFFF',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    justifyContent: 'center',
  },
  freezeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#000',
  },
  scanBannerAction: {
    marginLeft: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.22)',
  },
  scanBannerActionText: {
    color: Colors.neonCyan,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  header: {
    alignItems: 'center',
    paddingTop: 16,
    paddingHorizontal: 20,
  },
  settingsButton: {
    position: 'absolute',
    right: 16,
    top: 12,
    padding: 8,
    zIndex: 5,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
    fontVariant: ['tabular-nums'],
  },
  bioTwinContainer: {
    position: 'relative',
    marginTop: 8,
  },
  lungAnnotation: {
    top: 125,
  },
  heartAnnotation: {
    top: 85,
  },
  contentFade: {
    height: 120,
    marginTop: -120,
    zIndex: 1,
  },
  contentCard: {
    backgroundColor: Colors.spaceCharcoal,
    zIndex: 1,
  },
  statsSection: {
    paddingHorizontal: 20,
    gap: 16,
  },
  metricsContainer: {
    gap: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButtons: {
    paddingHorizontal: 20,
    gap: 16,
    marginTop: 32,
    marginBottom: 20,
  },
  sosButtonContainer: {
    width: '100%',
    position: 'relative',
    marginBottom: 8,
  },
  sosButton: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 200, 0, 0.5)',
  },
  sosGlow: {
    position: 'absolute',
    top: 10,
    left: '10%',
    right: '10%',
    height: 40,
    backgroundColor: Colors.cautionAmber,
    opacity: 0.3,
    filter: 'blur(20px)',
    zIndex: -1,
    borderRadius: 20,
  },
  sosButtonInner: {
    width: '100%',
    height: 56,
    backgroundColor: 'transparent',
  },
  sosButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  logsButtonContainer: {
    width: '100%',
  },
  logsButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    marginTop: 4,
  },
  shareButtonText: {
    fontSize: 12,
    color: Colors.subtleText,
    fontWeight: '500',
  },
  disclaimer: {
    fontSize: 10,
    lineHeight: 15,
    color: Colors.subtleText,
    opacity: 0.4,
    textAlign: 'center',
    paddingHorizontal: 32,
    paddingBottom: 16,
  },
})
