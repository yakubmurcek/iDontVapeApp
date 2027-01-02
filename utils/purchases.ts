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
  // In whole cents: fractions like 83.88 / 12 land a hair below the real price.
  const value = Math.floor(Math.round(plan.price * 100) / 12) / 100
  // Written the way Apple wrote the billed price ("1 290,00 Kč" gives
  // "107,50 Kč"), so the two lines match whatever the phone's language is.
  const shaped = formatLike(plan.displayPrice, value)
  if (shaped) return shaped
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: plan.currency }).format(
      value,
    )
  } catch {
    return null
  }
}

/**
 * `value` written in the same shape as `sample`, a price string from the
 * store: same symbol and its position, decimal mark, grouping mark and number
 * of decimals. Null when `sample` holds no number this can read.
 */
export function formatLike(sample: string, value: number, maxDecimals?: number): string | null {
  const match = sample.match(/\d[\d.,\s\u00a0\u202f'\u2019]*\d|\d/)
  if (!match || match.index === undefined) return null
  const num = match[0]
  const tail = num.match(/([.,])(\d{1,2})$/)
  // A last "." or "," with one or two digits after it is the decimal mark;
  // three digits after it ("6,000") is grouping.
  const decimalMark = tail ? tail[1] : null
  const sampleDecimals = tail ? tail[2].length : 0
  const decimals = Math.min(sampleDecimals, maxDecimals ?? Infinity)
  const intPart = decimalMark ? num.slice(0, num.length - sampleDecimals - 1) : num
  const group = intPart.match(/[^\d]/)?.[0] ?? null
  const fixed = value.toFixed(decimals)
  const [whole, frac] = fixed.split('.')
  const grouped = group ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, group) : whole
  const written = frac && decimalMark ? `${grouped}${decimalMark}${frac}` : grouped
  return sample.slice(0, match.index) + written + sample.slice(match.index + num.length)
}

/**
 * How much the yearly plan saves against twelve monthly payments, as a whole
 * percent, or null when it can't be worked out or saves nothing.
 */
export function yearlySavingPercent(plans: readonly Plan[]): number | null {
  const year = plans.find((p) => p.period === 'year')?.price
  const month = plans.find((p) => p.period === 'month')?.price
  if (year == null || month == null) return null
  const yearCents = Math.round(year * 100)
  const monthsCents = Math.round(month * 100) * 12
  if (monthsCents <= 0) return null
  const saving = Math.floor(((monthsCents - yearCents) * 100) / monthsCents)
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

/** One entry of StoreKit's current entitlements (modules/store-entitlement). */
export interface EntitlementLike {
  productId: string
  expiresAt?: number
}

/**
 * Subscribed per StoreKit's current entitlements. That list already holds
 * only what Apple grants right now: subscribed, or in the billing grace
 * period (whose expiry date is already past, so it must not be filtered on),
 * verified and not revoked.
 */
export function statusFromEntitlements(
  entitlements: readonly EntitlementLike[],
): 'ACTIVE' | 'INACTIVE' {
  return entitlements.some((e) => ALL_PRODUCT_IDS.includes(e.productId)) ? 'ACTIVE' : 'INACTIVE'
}

/**
 * What Restore may claim. If Apple never answered (password prompt cancelled,
 * offline), an empty entitlement list doesn't prove there is nothing to restore,
 * so the answer is null: couldn't check.
 */
export function restoreOutcome(
  status: 'ACTIVE' | 'INACTIVE' | null,
  synced: boolean,
): 'ACTIVE' | 'INACTIVE' | null {
  return status === 'INACTIVE' && !synced ? null : status
}

/** Longest delay a JS timer takes (about 24.8 days). */
const MAX_TIMER_MS = 2 ** 31 - 1

/**
 * When to re-read StoreKit so a subscription that runs out while the app is
 * open relocks it on time: shortly after the soonest future expiry of ours,
 * or null when there is none to wait for.
 */
export function msUntilExpiryCheck(
  entitlements: readonly EntitlementLike[],
  now: number,
): number | null {
  const next = entitlements
    .filter((e) => ALL_PRODUCT_IDS.includes(e.productId) && typeof e.expiresAt === 'number')
    .map((e) => e.expiresAt as number)
    .filter((t) => t > now)
    .sort((a, b) => a - b)[0]
  if (next === undefined) return null
  return Math.min(next - now + 2000, MAX_TIMER_MS)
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

/**
 * Ask to Buy: StoreKit reports a purchase waiting for a parent's approval as
 * this error, not as a pending purchase. The approved transaction arrives
 * later through the purchase listener; a decline sends nothing at all.
 */
export const DEFERRED_PAYMENT = 'deferred-payment'

export function isDeferred(error: { code?: string } | null | undefined): boolean {
  return error?.code === DEFERRED_PAYMENT
}

/** The fields that say whether a delivered transaction still entitles its buyer. */
export interface TransactionLike {
  productId: string
  expirationDateIOS?: number | null
  revocationDateIOS?: number | null
}

/**
 * The longest a purchase StoreKit has verified outweighs an entitlement list
 * that does not show it yet (utils/verifiedPurchase.ts). The list normally
 * follows within seconds, but Apple's forum has reports of far longer. Three
 * days, or the purchase's own expiry if that is sooner, covers a weekend of
 * trouble at Apple; the most it can give away is three days to someone who got
 * a refund before the list ever showed the purchase.
 */
export const FRESH_PURCHASE_MS = 3 * 24 * 60 * 60_000

/**
 * Refunded, or withdrawn (e.g. left Family Sharing). OpenIAP 3.0.1 does not
 * deliver such transactions: a refund is seen when the entitlement list is next
 * read (launch, every foreground) and no longer has the purchase.
 */
export function isRevoked(purchase: TransactionLike): boolean {
  return purchase.revocationDateIOS != null
}

/**
 * May this transaction unlock the app on its own, when StoreKit's entitlement
 * list does not show it (yet)? A fresh purchase may: the person has just paid.
 * A refund or an old one replayed after it ran out may not; the billing grace
 * period is no exception, because the entitlement list itself shows that one.
 */
export function transactionUnlocks(purchase: TransactionLike, now: number): boolean {
  if (isRevoked(purchase)) return false
  return purchase.expirationDateIOS == null || purchase.expirationDateIOS > now
}

/** Our products only: the purchase listener also sees anything else StoreKit replays. */
export function isOurProduct(productId: string | null | undefined): boolean {
  return typeof productId === 'string' && ALL_PRODUCT_IDS.includes(productId)
}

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
