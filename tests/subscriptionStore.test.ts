import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FRESH_PURCHASE_MS, PRODUCT_IDS } from '../utils/purchases'

// The store against a scripted StoreKit: what the listener delivers, what the
// entitlement read says, and what requestPurchase resolves with.
const sk = vi.hoisted(() => ({
  entitlements: [] as { productId: string; expiresAt?: number }[],
  readFails: false,
  reads: 0,
  onPurchase: null as null | ((p: unknown) => void),
  requestResult: null as unknown,
  emitOnRequest: null as unknown,
  finished: [] as string[],
  tracked: [] as string[],
  disk: new Map<string, string>(),
  diskFails: false,
}))

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => {
      if (sk.diskFails) throw new Error('read failed')
      return sk.disk.get(key) ?? null
    },
    setItem: async (key: string, value: string) => {
      if (sk.diskFails) throw new Error('write failed')
      sk.disk.set(key, value)
    },
    removeItem: async (key: string) => void sk.disk.delete(key),
  },
}))

vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('@/modules/store-entitlement', () => ({
  readCurrentEntitlements: () => {
    sk.reads++
    return sk.readFails
      ? Promise.reject(new Error('read failed'))
      : Promise.resolve(sk.entitlements)
  },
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
  requestPurchase: async () => {
    if (sk.emitOnRequest) sk.onPurchase?.(sk.emitOnRequest)
    return sk.requestResult
  },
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
  sk.disk.clear()
  Object.assign(sk, {
    entitlements: [],
    readFails: false,
    requestResult: null,
    emitOnRequest: null,
    finished: [],
    tracked: [],
    diskFails: false,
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

  // OpenIAP 3.0.1 drops revoked transactions, so today only the re-read below
  // sees a refund; this covers a version that does deliver them.
  it('locks a subscriber whose refund is delivered while the app is open', async () => {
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

// OpenIAP emits the purchase event and also returns the same transaction, while
// Apple's entitlement list can lag behind both.
describe('a fresh purchase while the entitlement list lags', () => {
  afterEach(() => void vi.useRealTimers())
  const buy = async (extra: Record<string, unknown> = {}) => {
    store().start()
    await settle()
    sk.emitOnRequest = sk.requestResult = transaction('fresh', extra)
    await store().purchase(PRODUCT_IDS.monthly)
    await settle()
  }
  const later = (ms: number) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + ms)
  }

  it('lets the buyer in once, though the transaction arrives twice', async () => {
    await buy()
    expect(store().status).toBe('ACTIVE')
    expect(store().flow).toBe('idle')
    expect(sk.tracked.filter((e) => e === 'paywall_converted')).toHaveLength(1)
    expect(sk.finished).toEqual(['fresh'])
  })

  it('keeps them in when the app comes back before the list has caught up', async () => {
    await buy()
    expect(await store().refresh()).toBe('ACTIVE')
    expect(store().status).toBe('ACTIVE')
  })

  it('locks on a refund, once the list has shown the purchase and then drops it', async () => {
    await buy()
    sk.entitlements = [{ productId: PRODUCT_IDS.monthly, expiresAt: NOW + 30 * 24 * HOUR }]
    await store().refresh()
    sk.entitlements = []
    await store().refresh()
    expect(store().status).toBe('INACTIVE')
  })

  it('believes the list again when it never shows the purchase', async () => {
    await buy()
    later(FRESH_PURCHASE_MS + 1000)
    await store().refresh()
    expect(store().status).toBe('INACTIVE')
    // And stops asking.
    const reads = sk.reads
    await new Promise((resolve) => setTimeout(resolve, 1200))
    expect(sk.reads).toBe(reads)
  })

  /** The app is closed and opened again: memory is gone, the disk is not. */
  const reopen = async () => {
    store().reset()
    sk.emitOnRequest = sk.requestResult = null
    store().start()
    await settle()
  }

  it('keeps them in for a lag of hours, and across restarts', async () => {
    await buy()
    later(11 * 60_000)
    await store().refresh()
    expect(store().status).toBe('ACTIVE')
    await reopen()
    expect(store().status).toBe('ACTIVE')
    sk.readFails = true
    await reopen()
    expect(store().status).toBe('ACTIVE')
    // On disk: the product, the transaction and dates. Nothing else.
    const saved = [...sk.disk.values()].map((v) => JSON.parse(v) as object)
    expect(saved.map((v) => Object.keys(v).sort())).toEqual([
      ['expiresAt', 'productId', 'transactionId', 'until'],
    ])
  })

  it('Restore still works during the lag, and tells a non-payer the truth', async () => {
    await buy()
    await reopen()
    expect(await store().restore()).toBe('ACTIVE')
    sk.disk.clear()
    await reopen()
    expect(await store().restore()).toBe('INACTIVE')
  })

  it('a restart does not make the trust last longer, or outlive a refund the list showed', async () => {
    await buy()
    later(FRESH_PURCHASE_MS + 1000)
    await reopen()
    expect(store().status).toBe('INACTIVE')
    vi.useRealTimers()

    store().reset()
    await buy()
    sk.entitlements = [{ productId: PRODUCT_IDS.monthly, expiresAt: NOW + 30 * 24 * HOUR }]
    await reopen()
    sk.entitlements = []
    await reopen()
    expect(store().status).toBe('INACTIVE')
  })

  it('a refund delivered later ends it for good', async () => {
    await buy()
    sk.onPurchase?.(transaction('fresh', { revocationDateIOS: NOW }))
    await settle()
    await reopen()
    expect(store().status).toBe('INACTIVE')
  })

  it('an entry for the period before does not count as showing the renewal', async () => {
    sk.entitlements = [{ productId: PRODUCT_IDS.monthly, expiresAt: NOW + HOUR }]
    await buy()
    sk.entitlements = [] // the old period ran out, the new one is not listed yet
    await store().refresh()
    expect(store().status).toBe('ACTIVE')
  })

  it('does not trust a damaged, foreign or far-future record', async () => {
    for (const raw of [
      '{"productId',
      'null',
      JSON.stringify({
        productId: 'other',
        transactionId: '1',
        expiresAt: null,
        until: NOW + HOUR,
      }),
      JSON.stringify({
        productId: PRODUCT_IDS.monthly,
        transactionId: '1',
        expiresAt: null,
        until: NOW + 400 * 24 * HOUR,
      }),
    ]) {
      sk.disk.set('verified-purchase', raw)
      await reopen()
      expect(store().status).toBe('INACTIVE')
    }
  })

  it('leaves the purchase unfinished when it could not be saved, so Apple delivers it again', async () => {
    store().start()
    await settle()
    sk.diskFails = true
    sk.emitOnRequest = sk.requestResult = transaction('fresh')
    await store().purchase(PRODUCT_IDS.monthly)
    await settle()
    expect(store().status).toBe('ACTIVE')
    expect(sk.finished).toEqual([])
  })

  it('locks when the purchase itself runs out', async () => {
    await buy({ expirationDateIOS: Date.now() + 60_000 })
    expect(store().status).toBe('ACTIVE')
    later(61_000)
    await store().refresh()
    expect(store().status).toBe('INACTIVE')
  })
})

it('an old transaction replayed during a purchase leaves that purchase open', async () => {
  store().start()
  await settle()
  useSubscriptionStore.setState({ flow: 'buying', purchaseStarted: true })
  sk.onPurchase?.(transaction('old', { expirationDateIOS: NOW - HOUR }))
  await settle()
  expect(store()).toMatchObject({ flow: 'buying', purchaseStarted: true, status: 'INACTIVE' })
  expect(sk.tracked).not.toContain('paywall_converted')
})
