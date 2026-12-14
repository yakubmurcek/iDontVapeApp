import { ANALYTICS_EVENTS, track, type AnalyticsProperties } from '@/utils/analytics'
import {
  ALL_PRODUCT_IDS,
  PAYWALL_NAME,
  failureCode,
  isUserCancel,
  nextStatus,
  statusFromActive,
  toPlans,
  type Plan,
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

export type PurchaseFlow = 'idle' | 'buying' | 'pending' | 'failed'

interface SubscriptionState {
  status: SubscriptionStatus
  plans: Plan[]
  /** 'error' when StoreKit returned no plans: the wall offers Try again, never empty boxes. */
  plansState: 'idle' | 'loading' | 'ready' | 'error'
  flow: PurchaseFlow
  /** Analytics context of the wall a purchase started from. */
  wallContext: AnalyticsProperties

  start: () => () => void
  /** Re-read StoreKit's entitlements. Resolves with what it read, or null if the read failed. */
  refresh: () => Promise<'ACTIVE' | 'INACTIVE' | null>
  loadPlans: () => Promise<void>
  purchase: (productId: string, wallContext?: AnalyticsProperties) => Promise<void>
  /** Ask Apple for this Apple ID's purchases, then re-read. Null when the round trip failed. */
  restore: () => Promise<'ACTIVE' | 'INACTIVE' | null>
  /** Test-only. */
  reset: () => void
}

const initialState = {
  status: 'UNKNOWN' as SubscriptionStatus,
  plans: [] as Plan[],
  plansState: 'idle' as const,
  flow: 'idle' as PurchaseFlow,
  wallContext: {} as AnalyticsProperties,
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

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  ...initialState,

  start: () => {
    const onPurchase = async (purchase: Purchase) => {
      if (purchase.purchaseState === 'pending') {
        // Ask to Buy or a payment that needs action: nothing to unlock yet.
        // StoreKit replays the transaction here once it goes through.
        set({ flow: 'pending' })
        return
      }
      if (purchase.purchaseState !== 'purchased') return
      // Read the entitlement first, finish second: an unfinished transaction
      // is replayed at the next launch, so a crash in between loses nothing.
      await get().refresh()
      try {
        await finishTransaction({ purchase, isConsumable: false })
      } catch (err) {
        if (__DEV__) console.warn('[purchases] finishTransaction failed:', err)
      }
      // Only a purchase this session started is a conversion; renewals and
      // replays also arrive here.
      if (get().flow === 'buying' || get().flow === 'pending') {
        track(ANALYTICS_EVENTS.paywallConverted, {
          ...get().wallContext,
          paywall_name: PAYWALL_NAME,
          product_id: purchase.productId,
        })
      }
      set({ flow: 'idle' })
    }

    const onError = (error: PurchaseErrorLike) => {
      if (get().flow !== 'buying' && get().flow !== 'pending') return
      if (isUserCancel(error)) {
        track(ANALYTICS_EVENTS.purchaseAbandoned, {
          ...get().wallContext,
          paywall_name: PAYWALL_NAME,
          product_id: error.productId ?? null,
        })
        set({ flow: 'idle' })
        return
      }
      track(ANALYTICS_EVENTS.purchaseFailed, {
        ...get().wallContext,
        paywall_name: PAYWALL_NAME,
        error: failureCode(error),
      })
      set({ flow: 'failed' })
    }

    // A build without the native module (web, Expo Go) must not crash the
    // root layout: the status stays UNKNOWN and the gate's recovery UI shows.
    let updated: { remove: () => void } | null = null
    let failed: { remove: () => void } | null = null
    try {
      updated = purchaseUpdatedListener((p) => void onPurchase(p))
      failed = purchaseErrorListener(onError)
    } catch (err) {
      if (__DEV__) console.warn('[purchases] StoreKit unavailable:', err)
      return () => {}
    }

    void connect()
      .then(() => Promise.all([get().refresh(), get().loadPlans()]))
      .catch((err: unknown) => {
        // Stays UNKNOWN: the gate's recovery UI (Try again, Restore) covers it.
        if (__DEV__) console.warn('[purchases] StoreKit connection failed:', err)
      })

    return () => {
      updated?.remove()
      failed?.remove()
      connected = null
      void endConnection().catch(() => {})
    }
  },

  refresh: async () => {
    let read: 'ACTIVE' | 'INACTIVE' | null = null
    try {
      await connect()
      read = statusFromActive(await getActiveSubscriptions(ALL_PRODUCT_IDS))
    } catch (err) {
      if (__DEV__) console.warn('[purchases] entitlement read failed:', err)
    }
    const status = nextStatus(get().status, read)
    if (status !== get().status) set({ status })
    return read
  },

  loadPlans: async () => {
    if (get().plansState === 'loading') return
    set({ plansState: 'loading' })
    try {
      await connect()
      const products = await fetchProducts({ skus: ALL_PRODUCT_IDS, type: 'subs' })
      const plans = toPlans(
        (products ?? []) as { id: string; displayPrice: string; currency: string }[],
      )
      set({ plans, plansState: plans.length > 0 ? 'ready' : 'error' })
    } catch (err) {
      if (__DEV__) console.warn('[purchases] loading plans failed:', err)
      set({ plansState: 'error' })
    }
  },

  purchase: async (productId, wallContext = {}) => {
    const flow = get().flow
    if (flow === 'buying' || flow === 'pending') return
    set({ flow: 'buying', wallContext })
    try {
      await connect()
      // The outcome arrives through the listeners in start(), not here.
      await requestPurchase({ request: { apple: { sku: productId } }, type: 'subs' })
    } catch (err) {
      onRequestError(err as PurchaseErrorLike, set, get)
    }
  },

  restore: async () => {
    try {
      await connect()
      await restorePurchases()
    } catch (err) {
      if (__DEV__) console.warn('[purchases] restore failed:', err)
      return null
    }
    return get().refresh()
  },

  reset: () => {
    connected = null
    set({ ...initialState })
  },
}))

/**
 * A request StoreKit rejected straight away (a cancel can arrive this way
 * too). Mirrors the error listener, which only fires for errors raised after
 * the sheet opened.
 */
function onRequestError(
  error: PurchaseErrorLike,
  set: (s: Partial<SubscriptionState>) => void,
  get: () => SubscriptionState,
) {
  // Whichever of this and the error listener sees the error first reports
  // it; the other finds the flow already idle or failed.
  if (get().flow !== 'buying') return
  if (isUserCancel(error)) {
    track(ANALYTICS_EVENTS.purchaseAbandoned, {
      ...get().wallContext,
      paywall_name: PAYWALL_NAME,
      product_id: error.productId ?? null,
    })
    set({ flow: 'idle' })
    return
  }
  if (__DEV__) console.warn('[purchases] purchase request failed:', error)
  track(ANALYTICS_EVENTS.purchaseFailed, {
    ...get().wallContext,
    paywall_name: PAYWALL_NAME,
    error: failureCode(error),
  })
  set({ flow: 'failed' })
}
