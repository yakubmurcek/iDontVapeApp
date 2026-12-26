/**
 * The wall after the 3 free days: a native screen in the app's own night-sky
 * look, with the live cloud. Replaces the Superwall web paywall (2026-12-14).
 *
 * Words: the approved "Remake 2026-11" copy (docs/store/listing-and-paywall-2026-11.md,
 * bullets as they were live), plus "Not now" (his yes 2026-12-05), which
 * closes the wall and leaves the app locked.
 *
 * App Review 3.1.2 on this screen: plan name and length, the billed price, the
 * yearly plan's price per month under it and smaller (Apple's February message
 * asked for the price per unit; the billed amount must stay the most
 * prominent), the renewal terms next to the button, Restore, Terms and Privacy.
 * Prices come from StoreKit in the storefront's currency; if they can't load,
 * the wall says so and offers Try again instead of showing empty boxes.
 */
import { CloudHero } from '@/components/today/CloudHero'
import { Burst } from '@/components/ui/Burst'
import { Button } from '@/components/ui/Button'
import { PressableScale } from '@/components/ui/PressableScale'
import { Sky } from '@/components/ui/Sky'
import { Colors, Night, Radius, Rounded } from '@/constants/Colors'
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/links'
import { WALL_PLACEMENT } from '@/hooks/usePaywallGate'
import { useQuit } from '@/hooks/useQuit'
import { useRestorePurchases } from '@/hooks/useRestorePurchases'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { deviceLocale } from '@/utils/locale'
import {
  formatLike,
  PAYWALL_NAME,
  PRODUCT_IDS,
  perMonthPrice,
  yearlySavingPercent,
  type Plan,
} from '@/utils/purchases'
import { formatMoney } from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import * as WebBrowser from 'expo-web-browser'
import React, { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  Platform,
  View,
  useWindowDimensions,
  type TextStyle,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { requireOptionalNativeModule } from 'expo'
import { LinearGradient } from 'expo-linear-gradient'
import { Bell, CalendarCheck, Wind, X } from 'lucide-react-native'

// Headline and button are the copy Jakub approved on 2026-12-05 for the
// Superwall wall (ai-brain ios-app-playbook round3-for-idontvape.md); the
// benefits are his three, shortened to one line each, plus craving-time
// reminders. "A new craving tactic every day" was untrue after day 7 (constants/steps.ts)
// and became the plans line on 2026-12-26. Look (Jakub, 2026-12-14, after three rejected versions): no
// cards, one cloudy-white icon color, lots of air, a close cross instead of a
// "Not now" button (like Opal and Endel), and real iOS Liquid Glass only on
// the two plans.
const BULLETS = [
  { text: 'Ride out any craving in 15 minutes', Icon: Wind },
  { text: 'A plan for what pulls you back', Icon: CalendarCheck },
  { text: 'A nudge before your hardest hours', Icon: Bell },
] as const

const RENEWAL = 'Renews automatically, cancel anytime.'

/**
 * In the free days a plan is optional and StoreKit charges at once (no trial is
 * passed to it), so the screen says both before anyone taps "I'm in".
 */
const PREVIEW_CHARGE = 'You pay today. Your free days need no plan.'

const open = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => {})

/**
 * The plans rise into place after the text above them. Movement only, no
 * fade: native glass doesn't render while a parent's opacity is below 1.
 */
const PLANS_RISE: EntryExitAnimationFunction = () => {
  'worklet'
  return {
    initialValues: { transform: [{ translateY: 40 }] },
    animations: {
      transform: [
        {
          translateY: withDelay(260, withSpring(0, { damping: 17, stiffness: 150, mass: 0.9 })),
        },
      ],
    },
  }
}

/** The money stats count up from 0 once the stats have slid in. */
const COUNT_DELAY_MS = 450
const COUNT_MS = 1100

/**
 * `celebrating`: the purchase (or restore) just went through. The gate keeps
 * the wall up for CELEBRATION_MS (utils/paywallGate.ts): a success haptic,
 * the cloud cheers in a burst of sparks, the headline turns to "You're in.",
 * the plans and button drop away, then the wall fades into the app.
 */
export function Paywall({
  celebrating = false,
  preview,
}: {
  celebrating?: boolean
  /**
   * Opened from Settings during the free days (app/(main)/plans.tsx): the same
   * plans, but nothing is locked, so the cross goes back instead of declining.
   */
  preview?: { trigger: string; onClose: () => void }
} = {}) {
  const reduceMotion = useReducedMotion()
  const { width, height } = useWindowDimensions()
  // Short phones (SE, mini): the plans must still sit above the button
  // without scrolling, so the cloud and spacing shrink.
  const compact = height < 760
  const plans = useSubscriptionStore((s) => s.plans)
  const plansState = useSubscriptionStore((s) => s.plansState)
  const flow = useSubscriptionStore((s) => s.flow)
  const loadPlans = useSubscriptionStore((s) => s.loadPlans)
  const purchase = useSubscriptionStore((s) => s.purchase)
  const wallTrigger = usePaywallGateStore((s) => s.wallTrigger)
  const markDeclined = usePaywallGateStore((s) => s.markDeclined)
  const { restore, restoring } = useRestorePurchases('paywall')

  const [selected, setSelected] = useState<string>(PRODUCT_IDS.yearly)
  const saving = yearlySavingPercent(plans)
  // Only the open purchase sheet holds the wall. Ask to Buy ('pending') does
  // not: StoreKit sends nothing if the parent declines.
  const busy = flow === 'buying'
  // Yearly first, unless StoreKit didn't return it.
  const chosen = plans.some((p) => p.id === selected) ? selected : (plans[0]?.id ?? selected)

  // Plans that failed at launch (offline then) get another try when the wall opens.
  // Until that try ends the wall shows it loading, so an old failure never
  // flashes "Try again" on open.
  const [retryingOnOpen, setRetryingOnOpen] = useState(
    plansState === 'error' || plansState === 'idle',
  )
  useEffect(() => {
    if (plansState === 'error' || plansState === 'idle') {
      void loadPlans().finally(() => setRetryingOnOpen(false))
    }
    useSubscriptionStore.getState().clearFailure()
    // Only on open: the Try again button covers later failures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const context = { placement: WALL_PLACEMENT, trigger: preview?.trigger ?? wallTrigger ?? null }

  // What "I'm in" charges, right under it (Apple 3.1.2: the billed amount).
  const shownPlans = plansState === 'error' && retryingOnOpen ? 'loading' : plansState
  const chosenPlan = plans.find((p) => p.id === chosen)
  const billing = chosenPlan
    ? `${wholePrice(chosenPlan)} a ${chosenPlan.period === 'year' ? 'year' : 'month'}. ${RENEWAL}`
    : RENEWAL

  const subscribe = () => {
    if (plansState !== 'ready') return
    setCheerKey((k) => k + 1)
    void purchase(chosen, context)
  }

  const notNow = () => {
    track(ANALYTICS_EVENTS.paywallDismissed, { ...context, paywall_name: PAYWALL_NAME })
    if (preview) preview.onClose()
    else markDeclined()
  }

  // Both plans and the button must be visible without scrolling. Measured on
  // an iPhone 13 (844 pt tall): a 203 pt cloud pushed the monthly plan under
  // the footer, so mid-size phones get a narrower cloud scene.
  // The value in money, as two small stats side by side: what's kept so far
  // and the year at this pace, from the weekly spend they gave in onboarding
  // (Jakub 2026-12-14: both numbers, but the two-line sentence was cluttered).
  // Hidden when unknown.
  const quit = useQuit()
  // Written like Apple's price ("229 Kč", not "CZK 229") when the currency
  // matches the store's, so the money lines and the plans read alike.
  const sample = plans.find((p) => p.currency === quit.currency)?.displayPrice
  const money = (n: number) =>
    (sample && formatLike(sample, Math.round(n), 0)) ||
    formatMoney(n, quit.currency, deviceLocale())
  const kept =
    quit.weeklySpend > 0 && quit.saved >= 1
      ? {
          sofar: quit.saved,
          year: Math.round((quit.weeklySpend * 52) / 100) * 100,
        }
      : null

  // The cloud scene, sized so everything fits without scrolling.
  const heroWidth = compact ? width * 0.8 : width
  const insets = useSafeAreaInsets()
  // The scene starts a little under the status bar's bottom edge: the cloud
  // (which floats up to 10 pt) still clears the clock, and the freed height
  // goes to the air under the headline.
  const sceneTop = Math.max(insets.top - 26, 0)
  // Bumped to make the hero cloud cheer (plan picked, Subscribe tapped).
  const [cheerKey, setCheerKey] = useState(0)

  // The celebration: the plans and the button drop away (movement only, for
  // the glass), so the wall's closing fade never shows the plans vanishing.
  const leave = useSharedValue(0)
  const celebrated = useRef(false)
  useEffect(() => {
    if (!celebrating || celebrated.current) return
    celebrated.current = true
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    AccessibilityInfo.announceForAccessibility("You're in.")
    setCheerKey((k) => k + 1)
    // Reduce Motion: the plans and button go at once instead of dropping.
    leave.value = reduceMotion
      ? 1
      : withDelay(250, withTiming(1, { duration: 550, easing: Easing.in(Easing.cubic) }))
  }, [celebrating, leave, reduceMotion])
  // While celebrating, nothing behind "You're in." can be reached by
  // VoiceOver either (pointerEvents only stops touches).
  const goneForA11y = celebrating
    ? ({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const)
    : null
  const plansLeave = useAnimatedStyle(() => ({
    transform: [{ translateY: leave.value * height * 0.55 }],
  }))
  const footerLeave = useAnimatedStyle(() => ({
    opacity: 1 - leave.value,
    // Same distance as the plans, so the two fall as one block and never cross.
    transform: [{ translateY: leave.value * height * 0.55 }],
  }))

  return (
    <Animated.View
      entering={FadeIn.duration(350)}
      // Only after a purchase: "Not now" swaps straight to the locked screen.
      exiting={celebrating ? FadeOut.duration(450) : undefined}
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
    >
      <Sky />
      <SafeAreaView
        style={styles.safe}
        edges={['bottom']}
      >
        {/* The cloud on its scene, full width (no box edges), starting just
            under the status bar so the cloud itself clears the notch. */}
        <Animated.View
          entering={FadeIn.duration(600)}
          style={{ paddingTop: sceneTop }}
        >
          <CloudHero
            width={heroWidth}
            mood={busy ? 'excited' : 'calm'}
            cheerKey={cheerKey}
          />
          {celebrating ? (
            <>
              <Burst
                distance={170}
                delay={60}
                sparkScale={1.7}
              />
              <Burst
                distance={115}
                delay={320}
                sparkScale={1.3}
              />
            </>
          ) : null}
          {/* One sky from the top of the screen down into the scene: solid
              behind the status bar, then fading into the scene's own sky.
              Starting at 0 (not at the scene's top) matters: the Sky's lilac
              glow shows above the scene, and an overlay that starts lower
              cut that glow off in a hard line under the status bar. */}
          <LinearGradient
            colors={[SKY_UNDER_STATUS_BAR, SKY_UNDER_STATUS_BAR, 'rgba(18, 33, 80, 0)']}
            locations={[0, sceneTop / (sceneTop + HERO_FADE), 1]}
            style={[styles.heroFade, { height: sceneTop + HERO_FADE }]}
            pointerEvents="none"
          />
        </Animated.View>

        <View
          style={[styles.topBar, { top: insets.top }, celebrating && styles.hidden]}
          pointerEvents={celebrating ? 'none' : 'auto'}
          {...goneForA11y}
        >
          <Text
            style={styles.topLink}
            onPress={() => void restore()}
            accessibilityRole="button"
            suppressHighlighting
          >
            {restoring ? 'Restoring…' : 'Restore'}
          </Text>
          <PressableScale
            onPress={notNow}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={preview ? 'Close' : 'Not now'}
            accessibilityHint={
              preview ? 'Closes the plans.' : 'Closes the plans. The app stays locked.'
            }
            style={styles.close}
            hitSlop={12}
          >
            <X
              size={18}
              color={Colors.textMuted}
              strokeWidth={2.4}
            />
          </PressableScale>
        </View>

        <ScrollView
          // Unclipped while celebrating, so the plans drop off the screen
          // instead of into the scroll view's bottom edge.
          style={celebrating && styles.unclipped}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* "You're in." takes the question's place without changing the
              headline's height, so nothing under it jumps. */}
          <Animated.View entering={FadeInDown.duration(500).delay(120)}>
            <Text
              style={[styles.title, compact && styles.titleCompact, celebrating && styles.hidden]}
              accessibilityRole="header"
              {...goneForA11y}
            >
              {preview ? 'Choose your plan' : '3 days in. Keep going?'}
            </Text>
            {celebrating ? (
              <Animated.View
                style={styles.titleOver}
                entering={
                  reduceMotion
                    ? FadeIn.duration(250)
                    : ZoomIn.springify().damping(13).stiffness(170).mass(0.8)
                }
              >
                <Text
                  style={[styles.title, compact && styles.titleCompact]}
                  accessibilityRole="header"
                >
                  You&apos;re in.
                </Text>
              </Animated.View>
            ) : null}
          </Animated.View>
          {/* Its own section, so the even spacing gives it the same air as the
              others (Jakub 2026-12-14: too close under the headline). */}
          {kept ? (
            <Animated.View
              entering={FadeInDown.duration(500).delay(170)}
              style={styles.statsSection}
            >
              <View
                style={styles.stats}
                accessible
                accessibilityLabel={`${money(kept.sofar)} kept so far. ${money(kept.year)} a year at this pace.`}
              >
                <View style={styles.stat}>
                  <CountUp
                    to={kept.sofar}
                    format={money}
                    style={styles.statNumber}
                  />
                  <Text style={styles.statLabel}>kept so far</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <CountUp
                    to={kept.year}
                    format={money}
                    style={styles.statNumber}
                  />
                  <Text style={styles.statLabel}>a year at this pace</Text>
                </View>
              </View>
            </Animated.View>
          ) : null}

          <Animated.View
            entering={FadeInDown.duration(500).delay(220)}
            style={styles.bullets}
          >
            {BULLETS.map(({ text, Icon }) => (
              <View
                key={text}
                style={styles.bullet}
              >
                <View style={styles.icon}>
                  <Icon
                    size={15}
                    color={CLOUD_WHITE}
                    strokeWidth={2.2}
                  />
                </View>
                <Text style={styles.bulletText}>{text}</Text>
              </View>
            ))}
          </Animated.View>

          {/* The plans rise in and drop away by movement alone: native glass
              doesn't render while a parent's opacity is below 1. The loading
              and error boxes have no glass, so they fade, and keep the plans'
              height so nothing below them jumps when the plans arrive. */}
          <Animated.View
            style={[styles.plans, plansLeave]}
            {...goneForA11y}
          >
            {shownPlans === 'ready' ? (
              <Animated.View
                key="plans"
                entering={reduceMotion ? undefined : PLANS_RISE}
                style={styles.plans}
              >
                {plans.map((plan) => (
                  <PlanRow
                    key={plan.id}
                    plan={plan}
                    selected={plan.id === chosen}
                    saving={plan.period === 'year' ? saving : null}
                    disabled={busy}
                    onPress={() => {
                      setSelected(plan.id)
                      setCheerKey((k) => k + 1)
                    }}
                  />
                ))}
              </Animated.View>
            ) : shownPlans === 'error' ? (
              <Animated.View
                key="error"
                entering={FadeIn.duration(250)}
                style={[styles.plansMessage, styles.plansBox]}
              >
                <Text style={styles.plansMessageText}>
                  We couldn&apos;t load the plans. Check your connection and try again.
                </Text>
                <Button
                  title="Try again"
                  variant="secondary"
                  onPress={() => void loadPlans()}
                />
              </Animated.View>
            ) : (
              <Animated.View
                key="loading"
                entering={FadeIn.duration(250).delay(150)}
                exiting={FadeOut.duration(150)}
                style={[styles.plansMessage, styles.plansBox]}
              >
                <ActivityIndicator color={Colors.accent} />
              </Animated.View>
            )}
          </Animated.View>
        </ScrollView>

        <Animated.View
          entering={FadeInDown.duration(500).delay(420)}
          style={styles.footer}
        >
          <Animated.View
            style={[styles.footerInner, footerLeave]}
            pointerEvents={celebrating ? 'none' : 'auto'}
            {...goneForA11y}
          >
            {flow === 'pending' ? (
              <Text
                style={styles.status}
                accessibilityLiveRegion="polite"
              >
                {preview
                  ? 'Waiting for approval. You can keep using the app.'
                  : 'Waiting for approval. The app opens as soon as it goes through.'}
              </Text>
            ) : flow === 'failed' ? (
              <Text
                style={[styles.status, styles.statusWarn]}
                accessibilityLiveRegion="polite"
              >
                The purchase didn&apos;t go through. Try again?
              </Text>
            ) : null}
            {/* Dimmed here: PressableScale's animated opacity hides Button's own disabled look. */}
            <View style={plansState !== 'ready' && styles.dimmed}>
              <Button
                title="I'm in"
                size="lg"
                onPress={subscribe}
                loading={busy}
                disabled={plansState !== 'ready'}
                accessibilityHint={preview ? `${PREVIEW_CHARGE} ${RENEWAL}` : RENEWAL}
              />
            </View>
            <Text style={styles.renewal}>{billing}</Text>
            {preview ? <Text style={styles.renewal}>{PREVIEW_CHARGE}</Text> : null}
            <View style={styles.links}>
              <Link
                label="Terms"
                onPress={() => open(TERMS_OF_USE_URL)}
              />
              <Dot />
              <Link
                label="Privacy"
                onPress={() => open(PRIVACY_POLICY_URL)}
              />
            </View>
          </Animated.View>
        </Animated.View>
      </SafeAreaView>
    </Animated.View>
  )
}

function PlanRow({
  plan,
  selected,
  saving,
  disabled,
  onPress,
}: {
  plan: Plan
  selected: boolean
  saving: number | null
  disabled: boolean
  onPress: () => void
}) {
  const name = plan.period === 'year' ? 'Yearly' : 'Monthly'
  const per = plan.period === 'year' ? 'year' : 'month'
  const monthly = plan.period === 'year' ? perMonthPrice(plan) : null
  const shownPrice = wholePrice(plan)
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      scaleTo={0.98}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${name}, ${plan.displayPrice} a ${per}${monthly ? `, ${monthly} a month` : ''}`}
    >
      <Glass
        selected={selected}
        style={styles.plan}
      >
        <SelectedRing selected={selected} />
        <View style={styles.planLeft}>
          <View style={styles.planNameRow}>
            <Text style={styles.planName}>{name}</Text>
            {saving ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Save {saving}%</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.planRight}>
          <Text style={styles.planPrice}>
            {shownPrice}
            <Text style={styles.planPer}> / {per}</Text>
          </Text>
          {monthly ? <Text style={styles.planMonthly}>{monthly} / month</Text> : null}
        </View>
      </Glass>
    </PressableScale>
  )
}

/** "1 290 Kč", not "1 290,00 Kč": the ",00" is noise on a whole price. */
function wholePrice(plan: Plan): string {
  return plan.price !== null && Number.isInteger(plan.price)
    ? (formatLike(plan.displayPrice, plan.price, 0) ?? plan.displayPrice)
    : plan.displayPrice
}

/** The Sky gradient's color just under the status bar (sampled on an iPhone 13). */
const SKY_UNDER_STATUS_BAR = '#122150'

/** How far below the status bar the sky melts into the scene, in pt. */
const HERO_FADE = 64

/** The cloudy white of every icon on the wall: one color, no pastels. */
const CLOUD_WHITE = 'rgba(236, 238, 255, 0.92)'

/**
 * iOS Liquid Glass (iOS 26+) when the native module is in the build; looked up
 * optionally, so a build without it (or an older iOS) gets the plain
 * translucent card instead of crashing.
 */
const LIQUID_GLASS: React.ComponentType<
  ViewProps & {
    glassEffectStyle?: 'regular' | 'clear'
    colorScheme?: 'auto' | 'light' | 'dark'
    tintColor?: string
    isInteractive?: boolean
  }
> | null = (() => {
  const native = requireOptionalNativeModule<{ isLiquidGlassAvailable?: boolean }>(
    'ExpoGlassEffect',
  )
  if (Platform.OS !== 'ios' || !native?.isLiquidGlassAvailable) return null
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const glass = require('expo-glass-effect') as typeof import('expo-glass-effect')
  return glass.isGlassEffectAPIAvailable() ? glass.GlassView : null
})()

function Glass({
  children,
  style,
  selected,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  selected: boolean
}) {
  // The faint ring is on every plan; SelectedRing fades the bright one in.
  const ring = styles.ring
  if (LIQUID_GLASS) {
    return (
      <LIQUID_GLASS
        glassEffectStyle="clear"
        colorScheme="light"
        tintColor={selected ? 'rgba(185, 178, 255, 0.26)' : 'rgba(60, 76, 210, 0.2)'}
        isInteractive
        style={[styles.glassShape, ring, style]}
      >
        {children}
      </LIQUID_GLASS>
    )
  }
  return (
    <View
      style={[
        styles.glassShape,
        styles.glassFallback,
        selected && styles.glassFallbackSelected,
        ring,
        style,
      ]}
    >
      {children}
    </View>
  )
}

/**
 * The bright ring of the chosen plan. It fades and settles in instead of
 * snapping, and lives inside the plan, so it squishes with it when pressed.
 */
function SelectedRing({ selected }: { selected: boolean }) {
  const reduceMotion = useReducedMotion()
  const on = useSharedValue(selected ? 1 : 0)
  useEffect(() => {
    on.value = reduceMotion
      ? withTiming(selected ? 1 : 0, { duration: 120 })
      : selected
        ? withSpring(1, { damping: 16, stiffness: 260, mass: 0.7 })
        : withTiming(0, { duration: 180, easing: Easing.out(Easing.quad) })
  }, [on, reduceMotion, selected])
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.value),
    transform: [{ scale: 0.985 + 0.015 * on.value }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ringSelected, style]}
    />
  )
}

/**
 * A money figure that counts up from 0 to `to` once, then stays put. The
 * final figure is laid out underneath from the start, so the row never
 * resizes while the digits roll. Reduce Motion shows the figure at once.
 */
function CountUp({
  to,
  format,
  style,
}: {
  to: number
  format: (n: number) => string
  style: StyleProp<TextStyle>
}) {
  const reduceMotion = useReducedMotion()
  const [shown, setShown] = useState(reduceMotion ? to : 0)
  // Once per wall: the figure ticks up every 30 s (useQuit's clock), and a
  // later change just shows the new figure.
  const counted = useRef(false)
  useEffect(() => {
    if (reduceMotion || counted.current) {
      setShown(to)
      return
    }
    counted.current = true
    let finished = false
    let raf = 0
    let start = 0
    const step = (now: number) => {
      if (!start) start = now
      const p = Math.min(1, (now - start) / COUNT_MS)
      setShown(p === 1 ? to : to * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(step)
      else finished = true
    }
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(step)
    }, COUNT_DELAY_MS)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      // A count cut short (a new figure mid-way) starts again rather than
      // freezing; a finished one never repeats.
      if (!finished) counted.current = false
    }
  }, [to, reduceMotion])
  const done = shown === to
  return (
    <View>
      <Text
        style={[style, !done && styles.hidden]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {format(to)}
      </Text>
      {done ? null : (
        <Text
          style={[style, styles.counting]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {format(shown)}
        </Text>
      )}
    </View>
  )
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Text
      style={styles.link}
      onPress={onPress}
      accessibilityRole="link"
      suppressHighlighting
    >
      {label}
    </Text>
  )
}

function Dot() {
  return <Text style={styles.linkDot}>·</Text>
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 44,
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 2,
  },
  heroFade: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 },
  topLink: { color: Colors.textFaint, fontSize: 13, fontWeight: '500', paddingVertical: 8 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The sections share the height evenly, with air between them.
  body: {
    flexGrow: 1,
    justifyContent: 'space-evenly',
    paddingHorizontal: 32,
    paddingBottom: 8,
  },
  title: {
    ...Rounded,
    textAlign: 'center',
    color: Colors.text,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  titleCompact: { fontSize: 26, lineHeight: 31 },
  stats: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Extra air under the headline, on top of the even spacing.
  statsSection: { marginTop: 16 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statNumber: { ...Rounded, color: Colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: Colors.textFaint, fontSize: 13 },
  statDivider: { width: 1, height: 30, backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  bullets: { gap: 13, alignSelf: 'stretch', paddingHorizontal: 18 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletText: { flexShrink: 1, color: Colors.text, fontSize: 16, lineHeight: 21 },
  plans: { gap: 10 },
  glassShape: { borderRadius: 22, overflow: 'hidden' },
  glassFallback: { backgroundColor: 'rgba(255, 255, 255, 0.07)' },
  glassFallbackSelected: { backgroundColor: 'rgba(220, 217, 255, 0.14)' },
  ring: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)' },
  // Drawn over the faint 1 pt ring, from the plan's outer edge (an absolute
  // child starts inside the parent's border, hence the -1).
  ringSelected: {
    position: 'absolute',
    top: -1,
    left: -1,
    right: -1,
    bottom: -1,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(236, 238, 255, 0.85)',
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    minHeight: 58,
    paddingVertical: 10,
  },
  planLeft: { gap: 2 },
  planNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planName: { ...Rounded, color: Colors.text, fontSize: 17, fontWeight: '800' },
  badge: {
    backgroundColor: 'rgba(236, 238, 255, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: { ...Rounded, color: Colors.text, fontSize: 11, fontWeight: '800' },
  planPrice: { ...Rounded, color: Colors.text, fontSize: 17, fontWeight: '800' },
  planRight: { alignItems: 'flex-end', gap: 1 },
  // Smaller and fainter than the billed price (Apple's billing-amount rule).
  planMonthly: { color: Colors.textFaint, fontSize: 12, fontWeight: '500' },
  planPer: { color: Colors.textFaint, fontSize: 14, fontWeight: '500' },
  plansMessage: {
    padding: 18,
    gap: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  // The two plan rows' height (2 × 58 + the 10 gap), so a box swapping for
  // the plans moves nothing below it.
  plansBox: { minHeight: 126, justifyContent: 'center' },
  plansMessageText: { color: Colors.textMuted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  footer: { paddingHorizontal: 32, paddingTop: 4, paddingBottom: 12 },
  footerInner: { gap: 12 },
  status: { color: Colors.textMuted, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  statusWarn: { color: Night.peach },
  renewal: { color: Colors.textFaint, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  link: { color: Colors.textFaint, fontSize: 12, paddingVertical: 2 },
  linkDot: { color: Colors.textFaint, fontSize: 12 },
  dimmed: { opacity: 0.4 },
  hidden: { opacity: 0 },
  unclipped: { overflow: 'visible' },
  titleOver: { ...StyleSheet.absoluteFillObject, justifyContent: 'center' },
  counting: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
})
