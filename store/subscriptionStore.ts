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
  type EntitlementLike,
  type Plan,
  type StoreProductLike,
  type SubscriptionStatus,
} from '@/utils/purchases'
import {
  forgetVerifiedPurchase,
  loadVerifiedPurchase,
  saveVerifiedPurchase,
  shows,
  verifiedPurchase,
  type VerifiedPurchase,
} from '@/utils/verifiedPurchase'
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
 * The status is not persisted: every launch re-reads StoreKit's own entitlement
 * cache, which works offline. Only a purchase that list does not show yet is
 * kept, for a limited time (utils/verifiedPurchase.ts).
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
    connected = initConnection().then(
      (ok) => {
        // False, not an error, e.g. while Screen Time blocks purchases.
        if (!ok) connected = null
        return ok
      },
      (err: unknown) => {
        connected = null
        throw err
      },
    )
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

// A purchase StoreKit has just verified that its entitlement list may not show
// yet: until then an INACTIVE (or failed) read is lag, not a lapse. Ends with
// the first later read that does show it, with a refund, or at its `until`.
let fresh: { purchase: VerifiedPurchase; afterRead: number } | null = null
/** The one saved by an earlier run has been looked for. */
let freshLoaded = false

function endFresh() {
  fresh = null
  forgetVerifiedPurchase()
}

async function loadFresh(): Promise<void> {
  if (freshLoaded) return
  try {
    const saved = await loadVerifiedPurchase(Date.now())
    // A purchase made while this was loading is newer.
    if (saved && !freshLoaded) fresh = { purchase: saved, afterRead: 0 }
    freshLoaded = true
  } catch (err) {
    if (__DEV__) console.warn('[purchases] saved purchase unreadable:', err)
  }
}

type Read = Awaited<ReturnType<typeof readStatus>> | null

/** What to believe after read number `id`, given a purchase the list may still be missing. */
function believe(read: Read, id: number): 'ACTIVE' | 'INACTIVE' | null {
  if (fresh && read && id > fresh.afterRead && shows(read.entitlements, fresh.purchase)) endFresh()
  if (fresh && Date.now() >= fresh.purchase.until) endFresh()
  return fresh ? 'ACTIVE' : (read?.status ?? null)
}

// Transactions already handled this session: the listener and the resolved
// requestPurchase can both deliver the same one.
const handled = new Set<string>()

/** Subscribed per StoreKit, plus when to look again. Throws if StoreKit can't be read. */
async function readStatus(): Promise<{
  status: 'ACTIVE' | 'INACTIVE'
  recheckInMs: number | null
  entitlements: readonly EntitlementLike[]
}> {
  const native = readCurrentEntitlements()
  if (native) {
    const entitlements = await native
    return {
      status: statusFromEntitlements(entitlements),
      recheckInMs: msUntilExpiryCheck(entitlements, Date.now()),
      entitlements,
    }
  }
  // No native module (should not happen in an iOS build): expo-iap's read.
  await connect()
  const active = await getActiveSubscriptions(ALL_PRODUCT_IDS)
  return {
    status: statusFromActive(active),
    recheckInMs: null,
    entitlements: active.filter((s) => s.isActive).map((s) => ({ productId: s.productId })),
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
    // A refund would be the same transaction again, with a revocation date: not a
    // duplicate. OpenIAP 3.0.1 drops those; the re-read on foreground sees them.
    const id = purchase.transactionId ?? purchase.id
    const key = id && isRevoked(purchase) ? `${id}:revoked` : id
    if (key && handled.has(key)) return
    if (key) handled.add(key)

    // Read the entitlement first, finish second: an unfinished transaction is
    // replayed at the next launch, so a crash in between loses nothing.
    const now = Date.now()
    const unlocks = transactionUnlocks(purchase, now)
    let saved = true
    if (unlocks) {
      // StoreKit verified this transaction for one of our products, so the
      // person paid, and no read that lags behind it may lock them out again.
      fresh = { purchase: verifiedPurchase(purchase, id ?? '', now), afterRead: readsStarted }
      freshLoaded = true
      try {
        await saveVerifiedPurchase(fresh.purchase)
      } catch (err) {
        saved = false
        if (__DEV__) console.warn('[purchases] could not save the purchase:', err)
      }
    } else if (isRevoked(purchase)) {
      await loadFresh()
      if (fresh?.purchase.transactionId === id) endFresh()
    }
    const read = await get().refresh()
    // Also when the read failed.
    if (read !== 'ACTIVE' && unlocks) set({ status: 'ACTIVE' })
    // Finished means Apple never delivers it again, so not while the list still
    // lacks it and it could not be saved: the next launch would know nothing.
    if (saved || !fresh) {
      try {
        await finishTransaction({ purchase, isConsumable: false })
      } catch (err) {
        if (__DEV__) console.warn('[purchases] finishTransaction failed:', err)
      }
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
      await loadFresh()
      let result: Read = null
      try {
        result = await readStatus()
      } catch (err) {
        if (__DEV__) console.warn('[purchases] entitlement read failed:', err)
      }
      const read = believe(result, id)
      if (read === null) return null
      if (id < newestApplied) return read // an older read finished late
      newestApplied = id

      const status = nextStatus(get().status, read)
      if (status !== get().status) set({ status })

      if (expiryTimer) clearTimeout(expiryTimer)
      const recheckInMs = fresh
        ? fresh.purchase.until - Date.now() + 1000
        : (result?.recheckInMs ?? null)
      expiryTimer =
        recheckInMs === null ? null : setTimeout(() => void get().refresh(), recheckInMs)
      return read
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
      fresh = null
      freshLoaded = false
      if (expiryTimer) clearTimeout(expiryTimer)
      expiryTimer = null
      set({ ...initialState })
    },
  }
})
