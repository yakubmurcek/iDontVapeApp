/**
 * Pure analytics-consent helpers. No imports — safe to unit-test without
 * mocking native modules. Stateful wiring lives in utils/analyticsBootstrap;
 * the persisted value in store/settingsStore; region logic in utils/region.
 */

/**
 * Analytics consent state.
 *   - 'unset'   → not yet resolved (first run). Outside the EEA/UK this is
 *                 promoted to 'granted' automatically (opt-out model); inside,
 *                 it stays 'unset' until the user answers the consent prompt.
 *   - 'granted' → analytics enabled.
 *   - 'denied'  → analytics disabled; identity cleared.
 */
export type AnalyticsConsent = 'granted' | 'denied' | 'unset'

/**
 * Effective consent for a first-run user. A stored decision always wins; an
 * 'unset' user is auto-granted outside the EEA/UK (opt-out model), or left
 * 'unset' to await the prompt inside it (opt-in model).
 */
export function resolveInitialConsent(
  stored: AnalyticsConsent,
  consentRequired: boolean,
): AnalyticsConsent {
  if (stored !== 'unset') return stored
  return consentRequired ? 'unset' : 'granted'
}

/** Should the first-run consent prompt be shown? */
export function shouldPromptForConsent(
  stored: AnalyticsConsent,
  consentRequired: boolean,
): boolean {
  return stored === 'unset' && consentRequired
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
