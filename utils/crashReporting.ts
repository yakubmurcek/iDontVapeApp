/**
 * Crash reporting — consent-aware wrapper around @sentry/react-native.
 *
 * Mirrors utils/analytics: capture is gated on BOTH a configured DSN and
 * runtime consent. Sentry is initialized lazily the first time consent is
 * granted (never before), so a user who declines — or who hasn't yet answered
 * the EEA consent prompt — has no crash data collected at all. The same single
 * consent switch (settingsStore.analyticsConsent) drives PostHog and Sentry,
 * wired together in utils/analyticsBootstrap.
 *
 * Privacy posture: sendDefaultPii:false (no IP / cookies / user PII), EU data
 * residency (de.sentry.io ingest), NO session replay, NO profiling, explicit
 * environment tag. A beforeSend hook drops any JS event captured while consent
 * is not (or no longer) granted.
 *
 * NOTE: native hard crashes bypass beforeSend. Once the native handler is
 * installed on first consent, it keeps reporting native crashes until the next
 * app launch even if consent is revoked mid-session; JS errors stop instantly.
 * A full opt-out therefore takes effect for native crashes on next launch
 * (where init simply won't run). This is an accepted tradeoff for catching
 * startup-adjacent native crashes.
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

function initOnce(): void {
  if (initialized) return
  if (!crashReportingAllowed()) return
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
      debug: false,
      // Honour consent for JS-layer events even after init (e.g. mid-session
      // opt-out). Native hard crashes bypass these hooks — see file header.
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
 *   granted=true  → Sentry constructed lazily on first grant; capture enabled.
 *   granted=false → JS capture stops immediately and user/scope context is
 *                   cleared. Native handler persists until next launch.
 * Idempotent.
 */
export function setCrashReportingConsent(granted: boolean): void {
  if (granted === consentGranted) return
  consentGranted = granted
  if (granted) {
    initOnce()
    return
  }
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
