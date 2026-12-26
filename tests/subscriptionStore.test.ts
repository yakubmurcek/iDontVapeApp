import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PRODUCT_IDS } from '../utils/purchases'

// The store against a scripted StoreKit: what the listener delivers, what the
// entitlement read says, and what requestPurchase resolves with.
const sk = vi.hoisted(() => ({
  entitlements: [] as { productId: string; expiresAt?: number }[],
  readFails: false,
  onPurchase: null as null | ((p: unknown) => void),
  requestResult: null as unknown,
  finished: [] as string[],
  tracked: [] as string[],
}))

vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@/modules/store-entitlement', () => ({
  readCurrentEntitlements: () =>
    sk.readFails ? Promise.reject(new Error('read failed')) : Promise.resolve(sk.entitlements),
}))
vi.mock('@/utils/analytics', async (original) => ({
  ...(await original<typeof import('../utils/analytics')>()),
  track: (event: string) => sk.tracked.push(event),
}))
vi.mock('expo-iap', () => ({
  initConnection: async () => true,
  endConnection: async () => true,
  fetchProducts: async () => [],
  getActiveSubscriptions: async () => [],
  restorePurchases: async () => undefined,
  purchaseUpdatedListener: (cb: (p: unknown) => void) => {
    sk.onPurchase = cb
    return { remove: () => {} }
  },
  purchaseErrorListener: () => ({ remove: () => {} }),
  requestPurchase: async () => sk.requestResult,
  finishTransaction: async ({ purchase }: { purchase: { id: string } }) => {
    sk.finished.push(purchase.id)
  },
}))

const { useSubscriptionStore } = await import('../store/subscriptionStore')

const NOW = Date.now()
const HOUR = 3_600_000
function transaction(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    transactionId: id,
    productId: PRODUCT_IDS.monthly,
    purchaseState: 'purchased',
    expirationDateIOS: NOW + 30 * 24 * HOUR,
    ...extra,
  }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const store = () => useSubscriptionStore.getState()

beforeEach(() => {
  store().reset()
  Object.assign(sk, {
    entitlements: [],
    readFails: false,
    requestResult: null,
    finished: [],
    tracked: [],
  })
})

describe('a transaction StoreKit delivers', () => {
  it('lets the buyer in when the entitlement read lags or fails', async () => {
    store().start()
    await settle()
    sk.onPurchase?.(transaction('lagging'))
    await settle()
    expect(store().status).toBe('ACTIVE')

    store().reset()
    sk.readFails = true
    sk.onPurchase?.(transaction('unreadable'))
    await settle()
    expect(store().status).toBe('ACTIVE')
  })

  it('does not unlock for a replayed transaction that has already run out', async () => {
    store().start()
    await settle()
    sk.onPurchase?.(transaction('expired', { expirationDateIOS: NOW - HOUR }))
    await settle()
    expect(store().status).toBe('INACTIVE')
    // Still finished, or StoreKit replays it at every launch.
    expect(sk.finished).toEqual(['expired'])
  })

  it('does not unlock for a refund', async () => {
    store().start()
    await settle()
    sk.onPurchase?.(transaction('refunded', { revocationDateIOS: NOW - HOUR }))
    await settle()
    expect(store().status).toBe('INACTIVE')
  })

  it('locks a subscriber whose purchase is refunded while the app is open', async () => {
    sk.entitlements = [{ productId: PRODUCT_IDS.monthly, expiresAt: NOW + 24 * HOUR }]
    store().start()
    await settle()
    sk.onPurchase?.(transaction('one'))
    await settle()
    expect(store().status).toBe('ACTIVE')

    // The refund arrives as the same transaction, now with a revocation date.
    sk.entitlements = []
    sk.onPurchase?.(transaction('one', { revocationDateIOS: NOW }))
    await settle()
    expect(store().status).toBe('INACTIVE')
  })

  it('keeps a payer in the billing grace period, whose expiry date is past', async () => {
    sk.entitlements = [{ productId: PRODUCT_IDS.monthly, expiresAt: NOW - HOUR }]
    store().start()
    await settle()
    sk.onPurchase?.(transaction('grace', { expirationDateIOS: NOW - HOUR }))
    await settle()
    expect(store().status).toBe('ACTIVE')
  })
})

describe('the wall after a purchase request', () => {
  it('is usable again when StoreKit answers with no transaction at all', async () => {
    store().start()
    await settle()
    sk.requestResult = []
    await store().purchase(PRODUCT_IDS.monthly)
    expect(store().flow).toBe('idle')
    expect(store().status).toBe('INACTIVE')
  })

  it('is usable again when StoreKit hands back a transaction it already reported', async () => {
    store().start()
    await settle()
    sk.onPurchase?.(transaction('again', { expirationDateIOS: NOW - HOUR }))
    await settle()
    sk.requestResult = transaction('again', { expirationDateIOS: NOW - HOUR })
    await store().purchase(PRODUCT_IDS.monthly)
    expect(store().flow).toBe('idle')
    expect(sk.tracked).not.toContain('paywall_converted')
  })

  it('waits for approval, without a stuck button, when StoreKit returns a pending purchase', async () => {
    store().start()
    await settle()
    sk.requestResult = transaction('ask', { purchaseState: 'pending' })
    await store().purchase(PRODUCT_IDS.monthly)
    expect(store().flow).toBe('pending')
    expect(store().status).toBe('INACTIVE')
  })
})
