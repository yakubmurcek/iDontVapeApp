/**
 * Crash reporting — consent-aware wrapper around @sentry/react-native.
 *
 * Mirrors utils/analytics: capture is gated on a configured DSN AND runtime
 * consent. A beforeSend hook drops any JS event captured while consent is not
 * (or no longer) granted, so a user who declines — or who hasn't yet answered
 * the EEA consent prompt — emits no events to Sentry even though the SDK is
 * initialized. The same single consent switch (settingsStore.analyticsConsent)
 * drives PostHog and Sentry, wired together in utils/analyticsBootstrap.
 *
 * Sentry.init runs EAGERLY (at app start) so Sentry.wrap is happy — the SDK
 * refuses to wrap without an initialized client. The privacy stance is
 * preserved by beforeSend: until consent is granted, the hook returns null and
 * no event leaves the device. sendDefaultPii:false ensures no IP / cookies /
 * other default PII is collected in the first place.
 *
 * Privacy posture: sendDefaultPii:false, EU data residency (de.sentry.io
 * ingest), NO session replay, NO profiling, explicit environment tag.
 *
 * Tradeoff: eager init installs the native crash handler at first launch,
 * regardless of consent. Native hard crashes bypass beforeSend — so a user
 * who later declines consent could have a crash they didn't consent to sent
 * on a subsequent launch. This is an accepted tradeoff for using the official
 * Sentry.wrap HOC; the alternative (custom ErrorBoundary) replaced too much
 * official infrastructure.
 */

import * as Sentry from '@sentry/react-native'
import { isRunningInExpoGo } from 'expo'

// DSN is public and safe to embed (it only identifies where to send events).
// Env wins so builds can point at a different project without code changes.
const DSN =
  process.env.EXPO_PUBLIC_SENTRY_DSN ??
  'https://aa0e6194edeeb64e8141288cd39353c6@o4509179704705024.ingest.de.sentry.io/4511518219567184'

let initialized = false
let consentGranted = false

// Navigation tracing (screen-navigation timing spans, as disclosed in the
// privacy policy). Created once so app/_layout.tsx can register the router's
// navigation container on it. Time-to-initial-display needs native — off in
// Expo Go.
export const navigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: !isRunningInExpoGo(),
})

/**
 * Pure + testable gate: may crash reporting run at all? Requires a configured
 * DSN AND granted consent. Defaults read module state; args exist for tests.
 */
export function crashReportingAllowed(
  dsn: string = DSN,
  granted: boolean = consentGranted,
): boolean {
  return Boolean(dsn) && granted
}

/**
 * Initialize the Sentry SDK eagerly so Sentry.wrap is happy. beforeSend
 * gates capture on consent — until setCrashReportingConsent(true) is called,
 * every event the SDK would send is dropped. Idempotent.
 *
 * Must run before Sentry.wrap(RootLayout) in app/_layout.tsx.
 */
export function initSentry(): void {
  if (initialized) return
  if (!DSN) return
  initialized = true
  try {
    Sentry.init({
      dsn: DSN,
      environment: __DEV__ ? 'development' : 'production',
      // Privacy: do not collect IP address, cookies, or other default PII.
      sendDefaultPii: false,
      // Tracing: full sampling in dev, light sampling in production.
      tracesSampleRate: __DEV__ ? 1.0 : 0.1,
      // Slow/frozen-frame tracking is a native feature — unavailable in Expo Go.
      enableNativeFramesTracking: !isRunningInExpoGo(),
      integrations: (defaults) => [...defaults, navigationIntegration],
      debug: false,
      // Honour consent for JS-layer events (mid-session opt-out works
      // instantly). Native hard crashes bypass these hooks — see file header.
      beforeSend: (event) => (consentGranted ? event : null),
      beforeSendTransaction: (event) => (consentGranted ? event : null),
    })
  } catch (err) {
    if (__DEV__) console.warn('[sentry] init failed:', err)
    initialized = false
  }
}

/**
 * Grant or revoke crash-reporting consent at runtime.
 *   granted=true  → beforeSend starts allowing events through.
 *   granted=false → beforeSend drops events; user/scope context is cleared.
 * Idempotent.
 */
export function setCrashReportingConsent(granted: boolean): void {
  if (granted === consentGranted) return
  consentGranted = granted
  if (granted) return
  try {
    Sentry.getCurrentScope().clear()
  } catch (err) {
    if (__DEV__) console.warn('[sentry] scope clear on opt-out failed:', err)
  }
}

export function hasCrashReportingConsent(): boolean {
  return consentGranted
}

/** True when a DSN is configured (independent of consent). */
export function isCrashReportingEnabled(): boolean {
  return Boolean(DSN)
}

/**
 * Wipe any user-identifying context from the Sentry scope. Intended to be
 * called from the data-wipe flow (utils/appReset) so a wiped user isn't
 * re-linked across sessions. Does NOT touch consent — use
 * setCrashReportingConsent for that. Idempotent; safe to call when Sentry
 * was never initialized.
 */
export function clearCrashReportingContext(): void {
  if (!initialized) return
  try {
    Sentry.getCurrentScope().clear()
  } catch (err) {
    if (__DEV__) console.warn('[sentry] scope clear on data-wipe failed:', err)
  }
}
