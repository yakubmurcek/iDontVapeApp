import { getLocales } from 'expo-localization'

/** Currency of the device's region, e.g. "CZK"; USD when the OS gives none. */
export function deviceCurrency(): string {
  try {
    return getLocales()[0]?.currencyCode ?? 'USD'
  } catch {
    return 'USD'
  }
}

/** BCP 47 tag for number formatting, e.g. "cs-CZ". */
export function deviceLocale(): string {
  try {
    return getLocales()[0]?.languageTag ?? 'en-US'
  } catch {
    return 'en-US'
  }
}
