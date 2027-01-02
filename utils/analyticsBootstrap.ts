/**
 * Analytics bootstrap — resolves consent and wires user context into analytics.
 *
 * Call initAnalytics() once at app start (root layout). It:
 *   1. Reads the stored consent; without an answer analytics stays off (opt-in).
 *   2. Pushes the consent decision into the analytics layer.
 *   3. Registers slowly-changing context as super-properties.
 *   4. Subscribes to later consent changes (Settings toggle / consent prompt).
 *
 * Resolution waits for settings hydration so a persisted opt-out is respected
 * and an 'unset' default is never taken for an answer. Pure consent helpers
 * live in utils/consent.
 */

import { useSettingsStore } from '@/store/settingsStore'
import { getSlipDates, useUserStore } from '@/store/userStore'
import {
  ANALYTICS_EVENTS,
  register,
  setAnalyticsConsent,
  track,
  unregister,
} from '@/utils/analytics'
import { type AnalyticsConsent, bucketDaysClean } from '@/utils/consent'
import { initSentry, setCrashReportingConsent } from '@/utils/crashReporting'
import { emitInstallOnce } from '@/utils/installEvent'
import { MS_PER_DAY, computeQuitStats } from '@/utils/quit'
import { allDataLoaded, onDataLoaded } from '@/utils/storageRecovery'

/** What was registered last, so typing in Settings does not write it each time. */
let lastContext = ''

/**
 * Register slowly-changing context as super-properties. Safe to call often.
 * Waits for consent and for the saved data: before that it would say "not
 * onboarded, no spend" about everyone.
 */
export function syncAnalyticsContext(): void {
  const user = useUserStore.getState()
  const settings = useSettingsStore.getState()
  if (settings.analyticsConsent !== 'granted' || !allDataLoaded()) return
  const context = {
    onboarding_completed: user.hasCompletedOnboarding,
    notifications_enabled: settings.notificationsEnabled,
    has_motivation: user.motivation.length > 0,
    has_quit_fund_goal: user.moneyGoal != null,
    has_spend: user.weeklySpend > 0,
    trigger_count: user.triggers.length,
    days_clean_bucket: bucketDaysClean(
      Math.floor(
        computeQuitStats({ quitDate: user.quitDate, slipDates: getSlipDates() }).currentRunMs /
          MS_PER_DAY,
      ),
    ),
  }
  const key = JSON.stringify(context)
  if (key === lastContext) return
  lastContext = key
  // Builds before 2026-11-30 registered `top_trigger`; triggers stay on the
  // device (privacy policy, section 1), so drop it from this install.
  unregister('top_trigger')
  register(context)
}

/**
 * Emit `app_installed` exactly once per install. Called only after consent is
 * granted (so it isn't dropped by the analytics gate) and latched via a
 * persisted flag. This replaces Superwall's native `appInstall` event, which
 * fires at first SDK configure — before consent is resolved — and would always
 * be swallowed by the gate. For a consent-denying user it never fires, which is
 * the correct privacy behaviour.
 */
function trackInstallOnce(): void {
  const settings = useSettingsStore.getState()
  emitInstallOnce({
    alreadyTracked: settings.installTracked,
    fire: () => track(ANALYTICS_EVENTS.appInstalled),
    markTracked: settings.setInstallTracked,
  })
}

function apply(consent: AnalyticsConsent): void {
  const granted = consent === 'granted'
  // One consent switch drives both behavioural analytics (PostHog) and crash
  // reporting (Sentry). Sentry.init is deferred to first grant so its native
  // crash handler is never installed for a consent-denying user; afterwards
  // setCrashReportingConsent keeps flipping the beforeSend gate for JS events.
  setAnalyticsConsent(granted)
  // A no clears the registered context, so a later yes registers it again.
  if (!granted) lastContext = ''
  if (granted) initSentry()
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
    const consent = useSettingsStore.getState().analyticsConsent
    apply(consent)
    if (consent === 'granted') {
      syncAnalyticsContext()
      trackInstallOnce()
    }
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
      trackInstallOnce()
    }
  })

  // The context follows the data: once it has loaded, and as it changes.
  const unsubContext = [
    onDataLoaded(syncAnalyticsContext),
    useUserStore.subscribe(syncAnalyticsContext),
    useSettingsStore.subscribe(syncAnalyticsContext),
  ]

  return () => {
    unsubContext.forEach((stop) => stop())
    unsubHydrate?.()
    unsubChanges()
  }
}
