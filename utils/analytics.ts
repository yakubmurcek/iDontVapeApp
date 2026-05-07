/**
 * Analytics — thin wrapper around posthog-react-native that no-ops cleanly
 * when an API key isn't configured.
 *
 * Why this layer exists: without telemetry the brief's verification
 * targets (D7 retention, paywall conversion, share rate) are unanswerable.
 * Tracking is intentionally event-explicit — no autocapture, no screen
 * autotracking — so privacy review and event taxonomy are predictable.
 *
 * Configuration: set `EXPO_PUBLIC_POSTHOG_API_KEY` in `.env`. Optionally
 * override `EXPO_PUBLIC_POSTHOG_HOST` (defaults to PostHog Cloud US). When
 * the key is unset, every call is a fast no-op — safe to call from
 * anywhere without runtime guards.
 *
 * Public surface:
 *   - track(event, properties?) — fire-and-forget event capture
 *   - identify(distinctId, properties?) — set the current user's identifier
 *   - reset() — clear identity (e.g., on data wipe)
 *
 * The PostHog client is constructed lazily on first `track()` call so the
 * app start path never blocks on SDK init.
 */

import PostHog from 'posthog-react-native'

const API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY ?? ''
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com'

/**
 * Centralized event names. Adding a new event? Add it here AND to the
 * AnalyticsEvent union below — both lookups should fail to compile if a
 * caller types an unknown event.
 */
export const ANALYTICS_EVENTS = {
  appOpened: 'app_opened',
  onboardingCompleted: 'onboarding_completed',
  paywallShown: 'paywall_shown',
  paywallConverted: 'paywall_converted',
  milestoneReached: 'milestone_reached',
  milestoneShared: 'milestone_shared',
  scanCompleted: 'scan_completed',
  relapseLogged: 'relapse_logged',
  cravingResisted: 'craving_resisted',
  cravingLost: 'craving_lost',
} as const

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS]

let client: PostHog | null = null
let initAttempted = false

function getClient(): PostHog | null {
  if (!API_KEY) return null
  if (initAttempted) return client
  initAttempted = true
  try {
    client = new PostHog(API_KEY, {
      host: HOST,
      // Disable everything we don't want — we control instrumentation
      // explicitly. Autocapture / screen tracking would create noisy events
      // and complicate the privacy review.
      captureAppLifecycleEvents: false,
    })
  } catch (err) {
    if (__DEV__) console.warn('[analytics] init failed:', err)
    client = null
  }
  return client
}

/**
 * Property shape callers can pass. We accept the permissive union (rather
 * than PostHog's stricter JsonType) so call sites don't need to coerce
 * primitives. Conversion to JSON happens inside PostHog's batching layer;
 * any non-serializable value would be dropped at flush time.
 */
type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined | string[] | number[]
>

export function track(event: AnalyticsEvent, properties?: AnalyticsProperties): void {
  const c = getClient()
  if (!c) return
  try {
    // Cast to satisfy PostHog's JsonType — values are JSON-safe by construction.
    c.capture(event, properties as Record<string, never>)
  } catch (err) {
    if (__DEV__) console.warn('[analytics] capture failed:', event, err)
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
  const c = getClient()
  if (!c) return
  try {
    c.reset()
  } catch (err) {
    if (__DEV__) console.warn('[analytics] reset failed:', err)
  }
}

/** True when an API key is configured. Useful for skipping work that's
 *  only meaningful when telemetry is on. */
export function isAnalyticsEnabled(): boolean {
  return Boolean(API_KEY)
}
