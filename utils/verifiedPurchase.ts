/**
 * The one purchase StoreKit has verified that its entitlement list may not
 * show yet, kept on disk so a payer who reopens the app meanwhile stays in.
 *
 * Two sources of truth, both Apple's: `Transaction.currentEntitlements` for the
 * subscription as such, and for a purchase made just now the verified
 * transaction the purchase itself returns, on which Apple says to give access:
 * - https://developer.apple.com/documentation/storekit/transaction/currententitlements
 * - https://developer.apple.com/documentation/storekit/transaction/updates
 * The list has been reported empty right after a verified purchase, and for longer:
 * - https://developer.apple.com/forums/thread/723126
 * - https://developer.apple.com/forums/thread/841930
 * Which one wins when is decided in store/subscriptionStore.ts (`believe`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  FRESH_PURCHASE_MS,
  isOurProduct,
  type EntitlementLike,
  type TransactionLike,
} from '@/utils/purchases'

const KEY = 'verified-purchase'

export interface VerifiedPurchase {
  productId: string
  transactionId: string
  expiresAt: number | null
  /** Trusted up to here at most, whatever the list says. */
  until: number
}

export function verifiedPurchase(
  purchase: TransactionLike,
  transactionId: string,
  now: number,
): VerifiedPurchase {
  const expiresAt = purchase.expirationDateIOS ?? null
  return {
    productId: purchase.productId,
    transactionId,
    expiresAt,
    until: Math.min(now + FRESH_PURCHASE_MS, expiresAt ?? Infinity),
  }
}

/**
 * Does the list show this purchase? An entry for the same product that runs out
 * earlier is the period before it: the list is still behind.
 */
export function shows(entitlements: readonly EntitlementLike[], p: VerifiedPurchase): boolean {
  return entitlements.some(
    (e) =>
      e.productId === p.productId &&
      (e.expiresAt === undefined || p.expiresAt === null || e.expiresAt >= p.expiresAt - 1000),
  )
}

/** Null when there is none, or none to believe. Rejects when storage can't be read. */
export async function loadVerifiedPurchase(now: number): Promise<VerifiedPurchase | null> {
  const raw = await AsyncStorage.getItem(KEY)
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as VerifiedPurchase
    // Further away than it can ever be set: the clock was moved, or the file edited.
    const valid = isOurProduct(p.productId) && p.until > now && p.until <= now + FRESH_PURCHASE_MS
    return valid ? p : null
  } catch {
    return null
  }
}

export function saveVerifiedPurchase(p: VerifiedPurchase): Promise<void> {
  return AsyncStorage.setItem(KEY, JSON.stringify(p))
}

/** A leftover record is harmless: it ends by itself, and every read that shows it clears it again. */
export function forgetVerifiedPurchase(): void {
  void AsyncStorage.removeItem(KEY).catch(() => {})
}
