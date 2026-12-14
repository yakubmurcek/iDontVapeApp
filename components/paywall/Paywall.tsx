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
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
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
import React, { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

// Headline, three of the bullets and the button are the copy Jakub approved
// on 2026-12-05 for the Superwall wall (ai-brain ios-app-playbook
// round3-for-idontvape.md, "The wall"); the fourth bullet is the push
// timing feature. One color, white ticks: "too cluttered, too many colors"
// (2026-12-14).
const BULLETS = [
  'A 15-minute plan for every craving',
  'A new step every day',
  'Evening check-ins and your night sky',
  'Reminders before cravings hit',
] as const

const RENEWAL = 'Renews automatically until you cancel. Cancel anytime in your Apple ID settings.'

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
  const cloud = useRef<CloudBuddyHandle>(null)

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

  // A hello from the cloud once the wall has settled.
  useEffect(() => {
    const t = setTimeout(() => cloud.current?.wiggle('happy'), 900)
    return () => clearTimeout(t)
  }, [])

  const context = { placement: WALL_PLACEMENT, trigger: wallTrigger ?? null }

  const subscribe = () => {
    if (plansState !== 'ready') return
    cloud.current?.nod('excited')
    void purchase(chosen, context)
  }

  const notNow = () => {
    track(ANALYTICS_EVENTS.paywallDismissed, { ...context, paywall_name: PAYWALL_NAME })
    markDeclined()
  }

  // Both plans and the button must be visible without scrolling. Measured on
  // an iPhone 13 (844 pt tall): a 203 pt cloud pushed the monthly plan under
  // the footer, so mid-size phones get a smaller cloud.
  // The value in money: what they've kept by not vaping, and the year ahead,
  // from the weekly spend they gave in onboarding. Hidden when unknown.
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

  const cloudSize = compact
    ? Math.min(104, width * 0.28)
    : height < 900
      ? Math.min(96, width * 0.25)
      : Math.min(220, width * 0.52)

  return (
    <Animated.View
      entering={FadeIn.duration(350)}
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
    >
      <Sky />
      <SafeAreaView
        style={styles.safe}
        edges={['top', 'bottom']}
      >
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View
            entering={FadeInDown.duration(600)}
            style={styles.cloudWrap}
          >
            <CloudBuddy
              ref={cloud}
              size={cloudSize}
              mood={busy ? 'excited' : 'soft'}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(500).delay(120)}>
            <Text
              style={[styles.title, compact && styles.titleCompact]}
              accessibilityRole="header"
            >
              3 days in. Keep going?
            </Text>
            <Text style={[styles.sub, compact && styles.subCompact]}>
              Your days stay saved either way.
            </Text>
          </Animated.View>

          {kept ? (
            <Animated.View
              entering={FadeInDown.duration(500).delay(170)}
              style={[styles.value, compact && styles.valueCompact]}
              accessible
              accessibilityLabel={`You've kept ${kept.sofar} so far. About ${kept.year} a year if you stay quit.`}
            >
              <Text style={styles.valueBig}>You&apos;ve kept {kept.sofar}</Text>
              <Text style={styles.valueSmall}>About {kept.year} a year if you stay quit</Text>
            </Animated.View>
          ) : null}

          <Animated.View
            entering={FadeInDown.duration(500).delay(220)}
            style={[styles.bullets, compact && styles.bulletsCompact]}
          >
            {BULLETS.map((b) => (
              <View
                key={b}
                style={styles.bullet}
              >
                <Check />
                <Text style={[styles.bulletText, compact && styles.bulletTextCompact]}>{b}</Text>
              </View>
            ))}
          </Animated.View>

          <Animated.View
            entering={FadeInDown.duration(500).delay(320)}
            style={[
              styles.plans,
              plansState === 'ready' && styles.plansRow,
              compact && styles.plansCompact,
            ]}
          >
            {plansState === 'ready' ? (
              plans.map((plan) => (
                <PlanRow
                  key={plan.id}
                  plan={plan}
                  selected={plan.id === chosen}
                  saving={plan.period === 'year' ? saving : null}
                  disabled={busy}
                  compact={compact}
                  onPress={() => {
                    setSelected(plan.id)
                    cloud.current?.feel('happy', 900)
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
          </Animated.View>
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
          <Text style={styles.renewal}>{RENEWAL}</Text>
          <View style={styles.links}>
            <Link
              label={restoring ? 'Restoring…' : 'Restore'}
              onPress={() => void restore()}
            />
            <Dot />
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
          <PressableScale
            onPress={notNow}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Not now"
            accessibilityHint="Closes the plans. The app stays locked."
            style={styles.notNow}
            hitSlop={8}
          >
            <Text style={styles.notNowText}>Not now</Text>
          </PressableScale>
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
  compact,
  onPress,
}: {
  plan: Plan
  selected: boolean
  saving: number | null
  disabled: boolean
  compact: boolean
  onPress: () => void
}) {
  const name = plan.period === 'year' ? 'Yearly' : 'Monthly'
  const per = plan.period === 'year' ? 'a year' : 'a month'
  const monthly = perMonthPrice(plan)
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      scaleTo={0.97}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${name}, ${plan.displayPrice} ${per}${monthly ? `, ${monthly} a month` : ''}`}
      style={[styles.plan, compact && styles.planCompact, selected && styles.planSelected]}
    >
      <Text style={styles.planName}>{name}</Text>
      <Text
        style={styles.planPrice}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {plan.displayPrice}
      </Text>
      <Text style={styles.planPer}>{per}</Text>
      <Text style={styles.planSmall}>
        {saving ? `Save ${saving}%` : monthly ? `${monthly} a month` : ' '}
      </Text>
    </PressableScale>
  )
}

function Check() {
  return (
    <View style={styles.check}>
      <Svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
      >
        <Path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke={Colors.text}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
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
  body: { paddingHorizontal: 24, paddingBottom: 12 },
  cloudWrap: { alignItems: 'center', marginTop: 8, marginBottom: 8 },
  title: {
    ...Rounded,
    textAlign: 'center',
    color: Colors.text,
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 36,
  },
  titleCompact: { fontSize: 26, lineHeight: 31 },
  subCompact: { fontSize: 15, lineHeight: 20 },
  bulletsCompact: { marginTop: 20, gap: 10 },
  bulletTextCompact: { fontSize: 15, lineHeight: 20 },
  planCompact: { paddingVertical: 12 },
  plansCompact: { marginTop: 20 },
  sub: {
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 8,
  },
  value: {
    marginTop: 20,
    paddingVertical: 12,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
  },
  valueCompact: { marginTop: 16, paddingVertical: 10 },
  valueBig: { ...Rounded, color: Colors.text, fontSize: 20, fontWeight: '800' },
  valueSmall: { color: Colors.textMuted, fontSize: 14, marginTop: 2 },
  bullets: { marginTop: 20, gap: 10, paddingHorizontal: 4 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bulletText: { flex: 1, color: Colors.text, fontSize: 16, lineHeight: 21 },
  check: { width: 18, alignItems: 'center', justifyContent: 'center' },
  plans: { marginTop: 20, gap: 12 },
  plansRow: { flexDirection: 'row' },
  plan: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  planSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: Colors.text,
  },
  planName: { color: Colors.textMuted, fontSize: 14, fontWeight: '600' },
  planPrice: { ...Rounded, color: Colors.text, fontSize: 22, fontWeight: '800', marginTop: 6 },
  planPer: { color: Colors.textMuted, fontSize: 13 },
  planSmall: { color: Colors.textFaint, fontSize: 12, marginTop: 6 },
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
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 4, gap: 8 },
  status: { color: Colors.textMuted, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  statusWarn: { color: Night.peach },
  renewal: {
    color: Colors.textFaint,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  link: { color: Colors.textMuted, fontSize: 13, fontWeight: '600', paddingVertical: 4 },
  linkDot: { color: Colors.textFaint, fontSize: 13 },
  dimmed: { opacity: 0.4 },
  notNow: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  notNowText: { color: Colors.textFaint, fontSize: 14, fontWeight: '600' },
})
