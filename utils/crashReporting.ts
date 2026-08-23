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
 * Sentry.init is DEFERRED until consent resolves: utils/analyticsBootstrap
 * calls initSentry() right after setCrashReportingConsent(true). That is safe
 * because Sentry.wrap does NOT require an initialized client (it only composes
 * error boundaries), so app/_layout.tsx keeps using the official HOC while the
 * SDK stays unconfigured. Until init runs nothing can leave the device at all,
 * which matters most for the native crash handler that Sentry.init installs:
 * deferring it means a user who never grants consent never gets one installed.
 * Once initialized, beforeSend still gates every JS event on the same consent
 * switch, so a mid-session opt-out stops JS capture instantly; the already-
 * installed native handler cannot be uninstalled from JS, but it exists only
 * in sessions where consent was granted at least once.
 *
 * Accepted tradeoff of the deferral: Sentry's App Start span is lost for good.
 * ReactNativeProfiler.componentDidMount fires during cold start, before init
 * runs, and _reportAppStart early-returns when getClient() is null while
 * appStartReported has already latched, so there is no later window to report
 * it. We accept losing app-launch timing rather than initializing before
 * consent. Screen-navigation spans and slow/frozen-frame tracking still work
 * once initialized, which is what the privacy policy discloses.
 *
 * Privacy posture: sendDefaultPii:false, EU data residency (de.sentry.io
 * ingest), NO session replay, NO profiling, explicit environment tag.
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
 * Initialize the Sentry SDK. Called from utils/analyticsBootstrap only once
 * consent resolves as granted, so the native crash handler is installed just
 * for users who opted in. beforeSend keeps gating JS events afterwards, so a
 * later opt-out stops capture mid-session. Idempotent.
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
      // instantly). Native hard crash handling sits outside these hooks;
      // see the file header for why deferring init keeps it consent-gated.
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
