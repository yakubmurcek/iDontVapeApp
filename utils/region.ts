/**
 * The device's region code, from its language/region settings: never GPS or an
 * IP-derived location. Picks the quit lines in constants/help.ts.
 */
import { getLocales } from 'expo-localization'

/** Best-effort device region code (e.g. 'DE', 'US'), or null if unavailable. */
export function getDeviceRegionCode(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null
  } catch {
    return null
  }
}
