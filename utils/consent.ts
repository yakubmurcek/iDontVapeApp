/**
 * Pure analytics-consent helpers. No imports — safe to unit-test without
 * mocking native modules. Stateful wiring lives in utils/analyticsBootstrap;
 * the persisted value in store/settingsStore.
 */

/**
 * Analytics consent state. Nothing is collected before an answer, in any region
 * (App Review Guideline 5.1.1(ii)).
 *   - 'unset'   → not answered yet: analytics off, the consent prompt shows.
 *   - 'granted' → analytics enabled.
 *   - 'denied'  → analytics disabled; identity cleared.
 */
export type AnalyticsConsent = 'granted' | 'denied' | 'unset'

/** Should the first-run consent prompt be shown? */
export function shouldPromptForConsent(stored: AnalyticsConsent): boolean {
  return stored === 'unset'
}

/** Coarse day bucket — segment cohorts without storing an exact day count. */
export function bucketDaysClean(days: number): string {
  if (days <= 0) return '0'
  if (days <= 3) return '1-3'
  if (days <= 7) return '4-7'
  if (days <= 30) return '8-30'
  if (days <= 90) return '31-90'
  return '90+'
}
