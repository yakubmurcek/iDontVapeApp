import { readCurrentEntitlements } from '@/modules/store-entitlement'
import { ANALYTICS_EVENTS, track, type AnalyticsProperties } from '@/utils/analytics'
import {
  ALL_PRODUCT_IDS,
  PAYWALL_NAME,
  failureCode,
  isDeferred,
  isOurProduct,
  isRevoked,
  isUserCancel,
  restoreOutcome,
  msUntilExpiryCheck,
  nextStatus,
  statusFromActive,
  statusFromEntitlements,
  toPlans,
  transactionUnlocks,
  type Plan,
  type StoreProductLike,
  type SubscriptionStatus,
} from '@/utils/purchases'
import {
  endConnection,
  fetchProducts,
  finishTransaction,
  getActiveSubscriptions,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
  type Purchase,
} from 'expo-iap'
import { create } from 'zustand'

/**
 * Subscription state, straight from StoreKit 2 (see utils/purchases.ts).
 *
 * Not persisted: every launch re-reads StoreKit's own entitlement cache, which
 * works offline, so a flag on disk could only ever be a stale or edited one.
 *
 * The subscribed check goes through our own native module
 * (modules/store-entitlement: Transaction.currentEntitlements), because
 * expo-iap's read refuses to run under Screen Time purchase limits and drops
 * subscriptions in Apple's billing grace period. Buying, restoring and the
 * plans go through expo-iap.
 *
 * `start()` runs once at app launch (app/_layout.tsx), not when the wall
 * opens: the purchase listener must be live from the first second to catch a
 * renewal, an Ask to Buy approval or a purchase that was interrupted by a
 * crash, which StoreKit replays at launch until it is finished.
 */

/** The fields of a StoreKit purchase error this app reads. */
interface PurchaseErrorLike {
  code?: string
  productId?: string | null
}

/**
 * - buying: the purchase sheet is up; the wall's controls wait.
 * - pending: Ask to Buy, waiting for a parent. The wall stays usable, because
 *   StoreKit sends nothing if the parent declines.
 * - failed: the last purchase didn't go through.
 */
export type PurchaseFlow = 'idle' | 'buying' | 'pending' | 'failed'

interface SubscriptionState {
  status: SubscriptionStatus
  plans: Plan[]
  /** 'error' when StoreKit returned no plans: the wall offers Try again, never empty boxes. */
  plansState: 'idle' | 'loading' | 'ready' | 'error'
  flow: PurchaseFlow
  /** Analytics context of the wall a purchase started from. */
  wallContext: AnalyticsProperties
  /** A purchase this session asked for that hasn't completed: only that one is a conversion. */
  purchaseStarted: boolean

  start: () => () => void
  /** Re-read StoreKit's entitlements. Resolves with what it read, or null if the read failed. */
  refresh: () => Promise<'ACTIVE' | 'INACTIVE' | null>
  loadPlans: () => Promise<void>
  purchase: (productId: string, wallContext?: AnalyticsProperties) => Promise<void>
  /** Ask Apple for this Apple ID's purchases, then re-read. Null when the read failed. */
  restore: () => Promise<'ACTIVE' | 'INACTIVE' | null>
  /** The wall reopened: forget a failed attempt's message. */
  clearFailure: () => void
  /** Test-only. */
  reset: () => void
}

const initialState = {
  status: 'UNKNOWN' as SubscriptionStatus,
  plans: [] as Plan[],
  plansState: 'idle' as const,
  flow: 'idle' as PurchaseFlow,
  wallContext: {} as AnalyticsProperties,
  purchaseStarted: false,
}

let connected: Promise<boolean> | null = null

/** One shared connection; a failed one is retried on the next call. */
function connect(): Promise<boolean> {
  if (!connected) {
    connected = initConnection().catch((err: unknown) => {
      connected = null
      throw err
    })
  }
  return connected
}

// Reads can finish out of order (the purchase listener and the foreground
// re-read both run when the purchase sheet closes). Only the newest read that
// finished may write the status.
let readsStarted = 0
let newestApplied = 0

// Re-read when the soonest subscription runs out, so an expiry relocks an
// app that stays open (StoreKit sends no event for it).
let expiryTimer: ReturnType<typeof setTimeout> | null = null

// Transactions already handled this session: the listener and the resolved
// requestPurchase can both deliver the same one.
const handled = new Set<string>()

/** Subscribed per StoreKit, plus when to look again. Throws if StoreKit can't be read. */
async function readStatus(): Promise<{
  status: 'ACTIVE' | 'INACTIVE'
  recheckInMs: number | null
}> {
  const native = readCurrentEntitlements()
  if (native) {
    const entitlements = await native
    return {
      status: statusFromEntitlements(entitlements),
      recheckInMs: msUntilExpiryCheck(entitlements, Date.now()),
    }
  }
  // No native module (should not happen in an iOS build): expo-iap's read.
  await connect()
  return {
    status: statusFromActive(await getActiveSubscriptions(ALL_PRODUCT_IDS)),
    recheckInMs: null,
  }
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => {
  const report = (
    event:
      | typeof ANALYTICS_EVENTS.paywallConverted
      | typeof ANALYTICS_EVENTS.purchaseAbandoned
      | typeof ANALYTICS_EVENTS.purchaseFailed,
    extra: AnalyticsProperties,
  ) => track(event, { ...get().wallContext, paywall_name: PAYWALL_NAME, ...extra })

  const onPurchase = async (purchase: Purchase) => {
    if (!isOurProduct(purchase.productId)) return
    if (purchase.purchaseState !== 'purchased') return
    // A refund is the same transaction again, with a revocation date: not a duplicate.
    const id = purchase.transactionId ?? purchase.id
    const key = id && isRevoked(purchase) ? `${id}:revoked` : id
    if (key && handled.has(key)) return
    if (key) handled.add(key)

    // Read the entitlement first, finish second: an unfinished transaction is
    // replayed at the next launch, so a crash in between loses nothing.
    const read = await get().refresh()
    const unlocks = transactionUnlocks(purchase, Date.now())
    if (read !== 'ACTIVE' && unlocks) {
      // StoreKit verified this transaction for one of our products, so the
      // person paid even if the read failed or lagged: let them in now.
      set({ status: 'ACTIVE' })
    }
    try {
      await finishTransaction({ purchase, isConsumable: false })
    } catch (err) {
      if (__DEV__) console.warn('[purchases] finishTransaction failed:', err)
    }
    // A refund or a run-out transaction says nothing about a purchase in progress.
    if (!unlocks && read !== 'ACTIVE') return
    // Only a purchase this session asked for is a conversion; renewals and
    // replays also arrive here.
    if (get().purchaseStarted) {
      report(ANALYTICS_EVENTS.paywallConverted, { product_id: purchase.productId })
    }
    set({ flow: 'idle', purchaseStarted: false })
  }

  /** The listener and a rejected requestPurchase both report errors; the first one wins. */
  const onPurchaseError = (error: PurchaseErrorLike) => {
    if (get().flow !== 'buying') return
    if (isDeferred(error)) {
      set({ flow: 'pending' })
      return
    }
    if (isUserCancel(error)) {
      report(ANALYTICS_EVENTS.purchaseAbandoned, { product_id: error.productId ?? null })
      set({ flow: 'idle', purchaseStarted: false })
      return
    }
    if (__DEV__) console.warn('[purchases] purchase failed:', error)
    report(ANALYTICS_EVENTS.purchaseFailed, { error: failureCode(error) })
    set({ flow: 'failed', purchaseStarted: false })
  }

  return {
    ...initialState,

    start: () => {
      // A build without the native module (web, Expo Go) must not crash the
      // root layout: the status stays UNKNOWN and the gate's recovery UI shows.
      let updated: { remove: () => void } | null = null
      let failed: { remove: () => void } | null = null
      try {
        updated = purchaseUpdatedListener((p) => void onPurchase(p))
        failed = purchaseErrorListener(onPurchaseError)
      } catch (err) {
        if (__DEV__) console.warn('[purchases] StoreKit unavailable:', err)
        return () => {}
      }

      // The entitlement read does not need the store connection; the plans do.
      void get().refresh()
      void connect()
        .then(() => get().loadPlans())
        .catch((err: unknown) => {
          if (__DEV__) console.warn('[purchases] StoreKit connection failed:', err)
        })

      return () => {
        updated?.remove()
        failed?.remove()
        if (expiryTimer) clearTimeout(expiryTimer)
        expiryTimer = null
        connected = null
        void endConnection().catch(() => {})
      }
    },

    refresh: async () => {
      const id = ++readsStarted
      let result: Awaited<ReturnType<typeof readStatus>> | null = null
      try {
        result = await readStatus()
      } catch (err) {
        if (__DEV__) console.warn('[purchases] entitlement read failed:', err)
      }
      if (!result) return null
      if (id < newestApplied) return result.status // an older read finished late
      newestApplied = id

      const status = nextStatus(get().status, result.status)
      if (status !== get().status) set({ status })

      if (expiryTimer) clearTimeout(expiryTimer)
      expiryTimer =
        result.recheckInMs === null
          ? null
          : setTimeout(() => void get().refresh(), result.recheckInMs)
      return result.status
    },

    loadPlans: async () => {
      if (get().plansState === 'loading') return
      set({ plansState: 'loading' })
      try {
        await connect()
        const products = await fetchProducts({ skus: ALL_PRODUCT_IDS, type: 'subs' })
        const plans = toPlans((products ?? []) as StoreProductLike[])
        set({ plans, plansState: plans.length > 0 ? 'ready' : 'error' })
      } catch (err) {
        if (__DEV__) console.warn('[purchases] loading plans failed:', err)
        set({ plansState: 'error' })
      }
    },

    purchase: async (productId, wallContext = {}) => {
      if (get().flow === 'buying') return
      set({ flow: 'buying', wallContext, purchaseStarted: true })
      try {
        await connect()
        const result = await requestPurchase({
          request: { apple: { sku: productId } },
          type: 'subs',
        })
        // Normally the listener delivers the outcome. If StoreKit hands back a
        // transaction it already reported (no new event), finish from here so
        // the button can't spin forever.
        if (get().flow === 'buying') {
          const purchases = (Array.isArray(result) ? result : result ? [result] : []) as Purchase[]
          const ours = purchases.find((p) => isOurProduct(p.productId))
          if (ours?.purchaseState === 'pending') {
            set({ flow: 'pending' })
            return
          }
          if (ours) await onPurchase(ours)
          // Nothing new came back: read the entitlement once more and free the
          // wall, whose button and cross both wait while a purchase is open.
          if (get().flow === 'buying') {
            await get().refresh()
            set({ flow: 'idle' })
          }
        }
      } catch (err) {
        onPurchaseError(err as PurchaseErrorLike)
      }
    },

    restore: async () => {
      let synced = true
      try {
        await connect()
        await restorePurchases()
      } catch (err) {
        // Under Screen Time limits the sync is refused, but the entitlement
        // read below still sees a family-shared subscription.
        synced = false
        if (__DEV__) console.warn('[purchases] restore sync failed:', err)
      }
      return restoreOutcome(await get().refresh(), synced)
    },

    clearFailure: () => {
      if (get().flow === 'failed') set({ flow: 'idle' })
    },

    reset: () => {
      connected = null
      readsStarted = 0
      newestApplied = 0
      handled.clear()
      if (expiryTimer) clearTimeout(expiryTimer)
      expiryTimer = null
      set({ ...initialState })
    },
  }
})
