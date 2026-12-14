/**
 * Purchases: the app's own window onto Apple's StoreKit 2, through expo-iap.
 *
 * Replaces Superwall (2026-12-14): the wall is a native screen now
 * (components/paywall/Paywall.tsx), so this file only has to answer three
 * questions: which plans are for sale and at what local price, is this Apple ID
 * subscribed right now, and buy or restore one. StoreKit verifies every
 * transaction's signature on the device and keeps the entitlements in its own
 * cache, so the subscribed check also works offline.
 *
 * Everything that decides (which plan is the "best value", what counts as
 * subscribed, which error is a cancel) is a plain function here so it can be
 * unit-tested without the native module. The thin calls into expo-iap live in
 * store/subscriptionStore.ts.
 */

/** App Store Connect product IDs. Permanent: never rename them. */
export const PRODUCT_IDS = {
  yearly: 'subscription_annual_1',
  monthly: 'subscription_monthly_1',
} as const

export const ALL_PRODUCT_IDS: string[] = [PRODUCT_IDS.yearly, PRODUCT_IDS.monthly]

/** Analytics only: names this wall in the PostHog funnel (was the Superwall paywall name). */
export const PAYWALL_NAME = 'native-2026-12'

export type SubscriptionStatus = 'UNKNOWN' | 'ACTIVE' | 'INACTIVE'

export type PlanPeriod = 'year' | 'month'

/** A plan as the wall shows it. Prices are StoreKit's, in the storefront's currency. */
export interface Plan {
  id: string
  period: PlanPeriod
  /** The billed amount, formatted by StoreKit (e.g. "$49.99", "49,99 €"). */
  displayPrice: string
  /** Numeric price, for the per-month line and the saving. Null when StoreKit omits it. */
  price: number | null
  currency: string
}

/** The fields of an expo-iap subscription product this app reads. */
export interface StoreProductLike {
  id: string
  displayPrice: string
  price?: number | null
  currency: string
}

/**
 * Map StoreKit's products onto the two plans, yearly first. A product StoreKit
 * did not return (wrong ID, not approved yet) is left out; an empty result
 * means the wall shows its "couldn't load the plans" state, never empty boxes.
 */
export function toPlans(products: readonly StoreProductLike[]): Plan[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  const plans: Plan[] = []
  for (const [period, id] of [
    ['year', PRODUCT_IDS.yearly],
    ['month', PRODUCT_IDS.monthly],
  ] as const) {
    const p = byId.get(id)
    if (!p) continue
    plans.push({
      id,
      period,
      displayPrice: p.displayPrice,
      price: typeof p.price === 'number' && Number.isFinite(p.price) ? p.price : null,
      currency: p.currency,
    })
  }
  return plans
}

/**
 * The yearly plan's price per month, in the storefront's currency, for the
 * small line under the billed price. Apple's billing-amount rule: the billed
 * amount must be the most prominent price, so this one is shown smaller.
 * Null when the price or currency is unknown: better no line than a wrong one.
 */
export function perMonthPrice(plan: Plan, locale?: string): string | null {
  if (plan.period !== 'year' || plan.price === null || !plan.currency) return null
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: plan.currency,
    }).format(Math.floor((plan.price / 12) * 100) / 100)
  } catch {
    return null
  }
}

/**
 * How much the yearly plan saves against twelve monthly payments, as a whole
 * percent, or null when it can't be worked out or saves nothing.
 */
export function yearlySavingPercent(plans: readonly Plan[]): number | null {
  const year = plans.find((p) => p.period === 'year')?.price
  const month = plans.find((p) => p.period === 'month')?.price
  if (year == null || month == null || month <= 0) return null
  const saving = Math.floor((1 - year / (month * 12)) * 100)
  return saving > 0 ? saving : null
}

/** The fields of an expo-iap active subscription this app reads. */
export interface ActiveSubscriptionLike {
  productId: string
  isActive: boolean
}

/**
 * What counts as subscribed: StoreKit lists an active entitlement for one of
 * our products. The single definition every path (launch, foreground,
 * purchase, restore, retry) goes through.
 */
export function statusFromActive(subs: readonly ActiveSubscriptionLike[]): 'ACTIVE' | 'INACTIVE' {
  return subs.some((s) => s.isActive && ALL_PRODUCT_IDS.includes(s.productId))
    ? 'ACTIVE'
    : 'INACTIVE'
}

/**
 * Which status to keep after a fresh read. A read that failed (`null`) never
 * changes anything: unknown must not read as subscribed, and a known
 * subscriber must not be locked out by a glitch. A successful read is the
 * truth, including ACTIVE -> INACTIVE when a subscription ran out.
 */
export function nextStatus(
  current: SubscriptionStatus,
  read: 'ACTIVE' | 'INACTIVE' | null,
): SubscriptionStatus {
  return read ?? current
}

/** expo-iap's code for a purchase sheet the user closed. */
export const USER_CANCELLED = 'user-cancelled'

export function isUserCancel(error: { code?: string } | null | undefined): boolean {
  return error?.code === USER_CANCELLED
}

/**
 * StoreKit's error text is long free text in the user's language. Analytics
 * keeps derived signals only, so a failure is reported by its code, capped.
 */
export function failureCode(error: { code?: string } | null | undefined): string {
  const code = error?.code ?? 'unknown'
  return code.length > 60 ? code.slice(0, 60) : code
}
