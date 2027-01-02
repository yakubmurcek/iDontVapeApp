/**
 * Analytics — consent-aware wrapper around posthog-react-native.
 *
 * Capture is gated on BOTH a configured key and runtime consent:
 *   track() is a no-op unless EXPO_PUBLIC_POSTHOG_API_KEY is set AND the user
 *   has granted consent (see utils/analyticsBootstrap + store/settingsStore).
 *
 * Privacy posture: explicit events only (no autocapture / no screen
 * autotracking), server-side IP→geo enrichment disabled ($geoip_disable), and
 * an anonymous PostHog-generated distinct id (we never call identify() with
 * PII, and never send free-text — only derived signals). Every event is tagged
 * `app_environment` so development traffic can be filtered out of production.
 *
 * Public surface:
 *   - track(event, properties?)          fire-and-forget capture
 *   - register(properties)               set/refresh super-properties (context)
 *   - setAnalyticsConsent(granted)       runtime opt-in / opt-out
 *   - identify(distinctId, properties?)  set identity (currently unused)
 *   - reset()                            clear identity (data wipe / opt-out)
 *   - flush()                            force-send queued events
 */

import PostHog from 'posthog-react-native'

const API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? ''
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com'

/**
 * Centralized event names. Reference these constants at call sites (typo-proof)
 * rather than raw strings. snake_case values are what PostHog stores.
 */
export const ANALYTICS_EVENTS = {
  // Lifecycle / acquisition
  appInstalled: 'app_installed',
  appOpened: 'app_opened',
  appBackgrounded: 'app_backgrounded',
  screenViewed: 'screen_viewed',

  // Consent
  analyticsOptedIn: 'analytics_opted_in',

  // Onboarding funnel
  onboardingStarted: 'onboarding_started',
  onboardingStepViewed: 'onboarding_step_viewed',
  onboardingStepCompleted: 'onboarding_step_completed',
  onboardingStepSkipped: 'onboarding_step_skipped',
  onboardingCompleted: 'onboarding_completed',

  // Engagement
  checkInLogged: 'check_in_logged',
  /** "Today, I don't vape" (or "Commit to tomorrow" after a slip). */
  commitMade: 'commit_made',
  /** First check-in of a local day: the day is closed (the daily loop's end). */
  dayClosed: 'day_closed',
  sosOpened: 'sos_opened',
  /** "Extra help" opened; props: region (US / UK / other). */
  helpOpened: 'help_opened',
  /** A call or text button there; props: item id only, never a number typed or texted. */
  helpActionTapped: 'help_action_tapped',
  /** A source link there; props: item id. */
  helpSourceOpened: 'help_source_opened',
  /** "Write to Jakub" tapped; props: source (settings / slip). Never the message. */
  supportEmailTapped: 'support_email_tapped',
  breathingStarted: 'breathing_started',
  breathingCompleted: 'breathing_completed',
  cravingResisted: 'craving_resisted',
  organDetailViewed: 'organ_detail_viewed',
  citationOpened: 'citation_opened',
  logsViewed: 'logs_viewed',
  quitFundGoalSet: 'quit_fund_goal_set',
  shareProgressTapped: 'share_progress_tapped',
  milestoneReached: 'milestone_reached',
  milestoneCelebrationViewed: 'milestone_celebration_viewed',
  milestoneCelebrationDismissed: 'milestone_celebration_dismissed',
  milestoneShared: 'milestone_shared',

  // Conversion (paywall + subscription)
  paywallTriggered: 'paywall_triggered',
  paywallShown: 'paywall_shown',
  paywallDismissed: 'paywall_dismissed',
  paywallSkipped: 'paywall_skipped',
  paywallConverted: 'paywall_converted',
  trialStarted: 'trial_started',
  purchaseRestored: 'purchase_restored',
  purchaseFailed: 'purchase_failed',
  purchaseAbandoned: 'purchase_abandoned',
  subscriptionStatusChanged: 'subscription_status_changed',

  // Retention / churn
  relapseLogged: 'relapse_logged',
  streakBroken: 'streak_broken',
  notificationsEnabled: 'notifications_enabled',
  notificationsDisabled: 'notifications_disabled',
  notificationOpened: 'notification_opened',
  /** A scheduled local push whose time has passed (reported on the next app open). */
  notificationSent: 'notification_sent',
  appDataReset: 'app_data_reset',
} as const

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS]

type AnalyticsValue = string | number | boolean | null | undefined | string[] | number[]
export type AnalyticsProperties = Record<string, AnalyticsValue>

/** Privacy + segmentation defaults applied to every event. */
const DEFAULTS: AnalyticsProperties = {
  // Disable server-side IP→geo enrichment: we don't collect location.
  $geoip_disable: true,
  app_environment: __DEV__ ? 'development' : 'production',
}

/** PostHog's reset also drops the defaults, so they go straight back on. */
function resetClient(c: PostHog): void {
  c.reset()
  void c.register(DEFAULTS as Record<string, never>)
}

let client: PostHog | null = null
let initAttempted = false
let consentGranted = false

/**
 * Pure + testable gate: may analytics run at all? Requires a configured key
 * AND granted consent. Defaults read module state; args exist for tests.
 */
export function analyticsAllowed(
  apiKey: string = API_KEY,
  granted: boolean = consentGranted,
): boolean {
  return Boolean(apiKey) && granted
}

function getClient(): PostHog | null {
  if (!analyticsAllowed()) return null
  if (initAttempted) return client
  initAttempted = true
  try {
    client = new PostHog(API_KEY, {
      host: HOST,
      // Explicit instrumentation only — no autocapture / screen autotracking.
      captureAppLifecycleEvents: false,
      // For the SDK's own requests too; its default is to look the place up.
      disableGeoip: true,
    })
    // Fire-and-forget: super-properties persist async and failures are
    // non-fatal (caught below / logged).
    void client.register(DEFAULTS as Record<string, never>)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] init failed:', err)
    client = null
  }
  return client
}

/**
 * Grant or revoke analytics consent at runtime.
 *   granted=true  → capture (re)enabled; client constructed lazily on next track.
 *   granted=false → clear the anonymous identity and stop all capture.
 * Idempotent.
 */
export function setAnalyticsConsent(granted: boolean): void {
  if (granted === consentGranted) return
  if (!granted) {
    // Clear identity while the client still exists, then close the gate.
    try {
      if (client) resetClient(client)
    } catch (err) {
      if (__DEV__) console.warn('[analytics] reset on opt-out failed:', err)
    }
    consentGranted = false
    return
  }
  consentGranted = true
}

export function hasAnalyticsConsent(): boolean {
  return consentGranted
}

export function track(event: AnalyticsEvent, properties?: AnalyticsProperties): void {
  const c = getClient()
  if (!c) return
  try {
    c.capture(event, properties as Record<string, never>)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] capture failed:', event, err)
  }
}

/** Register persistent super-properties (context attached to every event). */
export function register(properties: AnalyticsProperties): void {
  const c = getClient()
  if (!c) return
  try {
    // Fire-and-forget: same posture as the init-time registration above.
    void c.register(properties as Record<string, never>)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] register failed:', err)
  }
}

/** Remove a super-property registered by an earlier build. */
export function unregister(property: string): void {
  const c = getClient()
  if (!c) return
  try {
    void c.unregister(property)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] unregister failed:', err)
  }
}

export function identify(distinctId: string, properties?: AnalyticsProperties): void {
  const c = getClient()
  if (!c) return
  try {
    c.identify(distinctId, properties as Record<string, never>)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] identify failed:', err)
  }
}

export function reset(): void {
  // Use the live client directly: after opt-out the gate is closed and
  // getClient() would return null, but we still want reset to clear identity.
  const c = client
  if (!c) return
  try {
    resetClient(c)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] reset failed:', err)
  }
}

/** Force-send any queued events (e.g. before a data wipe). */
export async function flush(): Promise<void> {
  const c = client
  if (!c) return
  try {
    await c.flush()
  } catch (err) {
    if (__DEV__) console.warn('[analytics] flush failed:', err)
  }
}

/** True when an API key is configured (independent of consent). */
export function isAnalyticsEnabled(): boolean {
  return Boolean(API_KEY)
}
