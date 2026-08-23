/**
 * Region detection for analytics consent gating.
 *
 * Consent model:
 *   - EEA / UK  → opt-IN  (no analytics until the user accepts a prompt)
 *   - elsewhere → opt-OUT (analytics on by default, Settings toggle to disable)
 *
 * Detection is best-effort from the device locale's region code, which
 * reflects how the device is configured (language/region settings), not
 * GPS or IP-derived location; no better signal exists ($geoip_disable is a
 * deliberate choice). If the region is unknown we fail SAFE and treat the
 * user as consent-required (EEA), so we never track an EEA user by mistake.
 */
import { getLocales } from 'expo-localization'

// EU-27 + EEA (Iceland, Liechtenstein, Norway) + UK (UK GDPR / PECR).
const CONSENT_REQUIRED_REGIONS: ReadonlySet<string> = new Set([
  // EU 27
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  // EEA (non-EU)
  'IS',
  'LI',
  'NO',
  // UK
  'GB',
])

/**
 * Pure + testable: does this region code require prior opt-in consent?
 * Unknown/empty region → true (safe default).
 */
export function consentRequiredForRegion(regionCode?: string | null): boolean {
  if (!regionCode) return true
  return CONSENT_REQUIRED_REGIONS.has(regionCode.toUpperCase())
}

/** Best-effort device region code (e.g. 'DE', 'US'), or null if unavailable. */
export function getDeviceRegionCode(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null
  } catch {
    return null
  }
}

/** True when the current device is in a consent-required (EEA/UK) region. */
export function isConsentRequiredRegion(): boolean {
  return consentRequiredForRegion(getDeviceRegionCode())
}
