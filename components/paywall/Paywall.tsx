/**
 * The wall after the 3 free days: a native screen in the app's own night-sky
 * look, with the live cloud. Replaces the Superwall web paywall (2026-12-14).
 *
 * Words: the approved "Remake 2026-11" copy (docs/store/listing-and-paywall-2026-11.md,
 * bullets as they were live), plus "Not now" (his yes 2026-12-05), which
 * closes the wall and leaves the app locked.
 *
 * App Review 3.1.2 on this screen: plan name and length, the billed price as
 * the biggest price (the per-month line is smaller), the renewal terms next to
 * the button, Restore, Terms and Privacy. Prices come from StoreKit in the
 * storefront's currency; if they can't load, the wall says so and offers
 * Try again instead of showing empty boxes.
 */
import { CloudHero } from '@/components/today/CloudHero'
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
import * as WebBrowser from 'expo-web-browser'
import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  Platform,
  View,
  useWindowDimensions,
  type ViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { requireOptionalNativeModule } from 'expo'
import { LinearGradient } from 'expo-linear-gradient'
import { Bell, CalendarCheck, Wind, X } from 'lucide-react-native'

// Headline and button are the copy Jakub approved on 2026-12-05 for the
// Superwall wall (ai-brain ios-app-playbook round3-for-idontvape.md); the
// benefits are his three, shortened to one line each, plus craving-time
// reminders. Look (Jakub, 2026-12-14, after three rejected versions): no
// cards, one cloudy-white icon color, lots of air, a close cross instead of a
// "Not now" button (like Opal and Endel), and real iOS Liquid Glass only on
// the two plans.
const BULLETS = [
  { text: 'Ride out any craving in 15 minutes', Icon: Wind },
  { text: 'A new craving tactic every day', Icon: CalendarCheck },
  { text: 'A nudge before your hardest hours', Icon: Bell },
] as const

const RENEWAL = 'Renews automatically, cancel anytime.'

const open = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => {})

export function Paywall() {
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
  useEffect(() => {
    if (plansState === 'error' || plansState === 'idle') void loadPlans()
    useSubscriptionStore.getState().clearFailure()
    // Only on open: the Try again button covers later failures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const context = { placement: WALL_PLACEMENT, trigger: wallTrigger ?? null }

  // What "I'm in" charges, right under it (Apple 3.1.2: the billed amount).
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
    markDeclined()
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
          sofar: money(quit.saved),
          year: money(Math.round((quit.weeklySpend * 52) / 100) * 100),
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

  return (
    <Animated.View
      entering={FadeIn.duration(350)}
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

        <View style={[styles.topBar, { top: insets.top }]}>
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
            accessibilityLabel="Not now"
            accessibilityHint="Closes the plans. The app stays locked."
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
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View entering={FadeInDown.duration(500).delay(120)}>
            <Text
              style={[styles.title, compact && styles.titleCompact]}
              accessibilityRole="header"
            >
              3 days in. Keep going?
            </Text>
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
                accessibilityLabel={`${kept.sofar} kept so far. ${kept.year} a year at this pace.`}
              >
                <View style={styles.stat}>
                  <Text
                    style={styles.statNumber}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {kept.sofar}
                  </Text>
                  <Text style={styles.statLabel}>kept so far</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text
                    style={styles.statNumber}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {kept.year}
                  </Text>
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

          {/* No entrance animation on the plans: native glass doesn't render
              while a parent's opacity is below 1. */}
          <View style={styles.plans}>
            {plansState === 'ready' ? (
              plans.map((plan) => (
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
              ))
            ) : plansState === 'error' ? (
              <View style={styles.plansMessage}>
                <Text style={styles.plansMessageText}>
                  We couldn&apos;t load the plans. Check your connection and try again.
                </Text>
                <Button
                  title="Try again"
                  variant="secondary"
                  onPress={() => void loadPlans()}
                />
              </View>
            ) : (
              <View style={[styles.plansMessage, styles.plansLoading]}>
                <ActivityIndicator color={Colors.accent} />
              </View>
            )}
          </View>
        </ScrollView>

        <Animated.View
          entering={FadeInDown.duration(500).delay(420)}
          style={styles.footer}
        >
          {flow === 'pending' ? (
            <Text
              style={styles.status}
              accessibilityLiveRegion="polite"
            >
              Waiting for approval. The app opens as soon as it goes through.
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
              accessibilityHint={RENEWAL}
            />
          </View>
          <Text style={styles.renewal}>{billing}</Text>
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
        <Text style={styles.planPrice}>
          {shownPrice}
          <Text style={styles.planPer}> / {per}</Text>
        </Text>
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
  const ring = selected ? styles.ringSelected : styles.ring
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
  ringSelected: { borderWidth: 1.5, borderColor: 'rgba(236, 238, 255, 0.85)' },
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
  planPer: { color: Colors.textFaint, fontSize: 14, fontWeight: '500' },
  plansMessage: {
    padding: 18,
    gap: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  plansLoading: { alignItems: 'center', paddingVertical: 40 },
  plansMessageText: { color: Colors.textMuted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  footer: { paddingHorizontal: 32, paddingTop: 4, paddingBottom: 12, gap: 12 },
  status: { color: Colors.textMuted, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  statusWarn: { color: Night.peach },
  renewal: { color: Colors.textFaint, fontSize: 12, lineHeight: 16, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  link: { color: Colors.textFaint, fontSize: 12, paddingVertical: 2 },
  linkDot: { color: Colors.textFaint, fontSize: 12 },
  dimmed: { opacity: 0.4 },
})
