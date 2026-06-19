/**
 * Analytics bootstrap — resolves consent and wires user context into analytics.
 *
 * Call initAnalytics() once at app start (root layout). It:
 *   1. Resolves first-run consent (opt-out outside EEA/UK; opt-in inside).
 *   2. Pushes the consent decision into the analytics layer.
 *   3. Registers slowly-changing context as super-properties.
 *   4. Subscribes to later consent changes (Settings toggle / consent prompt).
 *
 * Resolution waits for settings hydration so a persisted opt-out is respected
 * (rather than transiently re-granted from the 'unset' default). Pure consent
 * helpers live in utils/consent; region logic in utils/region.
 */

import { useLogsStore } from '@/store/logsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, register, setAnalyticsConsent, track } from '@/utils/analytics'
import { type AnalyticsConsent, bucketDaysClean, resolveInitialConsent } from '@/utils/consent'
import { setCrashReportingConsent } from '@/utils/crashReporting'
import { isConsentRequiredRegion } from '@/utils/region'

/** Register slowly-changing context as super-properties. Safe to call often. */
export function syncAnalyticsContext(): void {
  const user = useUserStore.getState()
  const settings = useSettingsStore.getState()
  const triggers = useLogsStore.getState().getRecentTriggers(90)
  const topTrigger =
    Object.entries(triggers).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? null

  register({
    onboarding_completed: user.hasCompletedOnboarding,
    notifications_enabled: settings.notificationsEnabled,
    has_motivation: user.motivation.length > 0,
    has_quit_fund_goal: user.quitFundGoal != null,
    trigger_count: user.triggers.length,
    top_trigger: topTrigger,
    days_clean_bucket: bucketDaysClean(user.getDaysSinceQuit()),
  })
}

function apply(consent: AnalyticsConsent): void {
  const granted = consent === 'granted'
  // One consent switch drives both behavioural analytics (PostHog) and crash
  // reporting (Sentry). Sentry is initialized eagerly at app start (so
  // Sentry.wrap is happy); setCrashReportingConsent only flips the beforeSend
  // gate, it does not (re)initialize the SDK.
  setAnalyticsConsent(granted)
  setCrashReportingConsent(granted)
}

/**
 * Idempotent app-start wiring. Returns a teardown that removes subscriptions.
 *
 * @param onReady called once after consent is first resolved (post-hydration),
 *   so callers can fire the initial app-open event without it being dropped by
 *   the consent gate during the pre-hydration window.
 */
export function initAnalytics(onReady?: () => void): () => void {
  let readyFired = false
  const resolve = () => {
    const consentRequired = isConsentRequiredRegion()
    const stored = useSettingsStore.getState().analyticsConsent
    const resolved = resolveInitialConsent(stored, consentRequired)
    if (resolved !== stored) {
      // Persist the auto opt-out grant (non-EEA) so we don't re-resolve later.
      useSettingsStore.getState().setAnalyticsConsent(resolved)
    }
    apply(resolved)
    if (resolved === 'granted') syncAnalyticsContext()
    if (!readyFired) {
      readyFired = true
      onReady?.()
    }
  }

  // Respect a persisted opt-out: resolve only once settings have hydrated.
  if (useSettingsStore.persist.hasHydrated()) {
    resolve()
  }
  const unsubHydrate = useSettingsStore.persist.onFinishHydration(resolve)

  // React to later consent changes (Settings toggle, first-run prompt).
  const unsubChanges = useSettingsStore.subscribe((state, prev) => {
    if (state.analyticsConsent === prev.analyticsConsent) return
    apply(state.analyticsConsent)
    if (state.analyticsConsent === 'granted') {
      syncAnalyticsContext()
      track(ANALYTICS_EVENTS.analyticsOptedIn, {})
    }
  })

  return () => {
    unsubHydrate?.()
    unsubChanges()
  }
}
