import { describe, expect, it, vi } from 'vitest'

import { ANALYTICS_EVENTS } from '../utils/analytics'
import { mapSuperwallEvent } from '../utils/superwallAnalytics'

// utils/analytics.ts imports posthog-react-native at module load. Mock it so the
// pure mapper can be tested under node.
vi.mock('posthog-react-native', () => ({ default: class {} }))

// Minimal fixtures shaped like the discriminated SuperwallEvent union members
// we care about. Cast through `any` so the tests don't depend on every field of
// the SDK's large event types.
const product = { productIdentifier: 'com.idontvape.yearly' } as any
const paywallInfo = { name: 'main_paywall' } as any

describe('mapSuperwallEvent', () => {
  it('maps freeTrialStart → trial_started with product + paywall', () => {
    const mapped = mapSuperwallEvent({ event: 'freeTrialStart', product, paywallInfo } as any)
    expect(mapped).toEqual({
      event: ANALYTICS_EVENTS.trialStarted,
      properties: { product_id: 'com.idontvape.yearly', paywall_name: 'main_paywall' },
    })
  })

  it('maps transactionFail → purchase_failed with error + paywall', () => {
    const mapped = mapSuperwallEvent({
      event: 'transactionFail',
      error: 'payment_cancelled',
      paywallInfo,
    } as any)
    expect(mapped).toEqual({
      event: ANALYTICS_EVENTS.purchaseFailed,
      properties: { error: 'payment_cancelled', paywall_name: 'main_paywall' },
    })
  })

  it('caps an overlong transactionFail error to a bounded diagnostic string', () => {
    const longError = 'x'.repeat(500)
    const mapped = mapSuperwallEvent({
      event: 'transactionFail',
      error: longError,
      paywallInfo,
    } as any)
    const error = mapped?.properties?.error as string
    expect(error.length).toBe(121) // 120 chars + ellipsis
    expect(error.endsWith('…')).toBe(true)
  })

  it('maps transactionAbandon → purchase_abandoned with product + paywall', () => {
    const mapped = mapSuperwallEvent({ event: 'transactionAbandon', product, paywallInfo } as any)
    expect(mapped).toEqual({
      event: ANALYTICS_EVENTS.purchaseAbandoned,
      properties: { product_id: 'com.idontvape.yearly', paywall_name: 'main_paywall' },
    })
  })

  it('does NOT map appInstall — app_installed is emitted by analyticsBootstrap', () => {
    // Superwall's appInstall fires before consent, so the bridge ignores it;
    // see utils/analyticsBootstrap.trackInstallOnce.
    expect(mapSuperwallEvent({ event: 'appInstall' } as any)).toBeNull()
  })

  it('tolerates missing product / paywall fields with nulls', () => {
    const mapped = mapSuperwallEvent({ event: 'freeTrialStart' } as any)
    expect(mapped).toEqual({
      event: ANALYTICS_EVENTS.trialStarted,
      properties: { product_id: null, paywall_name: null },
    })
  })

  it('returns null for events we deliberately do not mirror', () => {
    // paywall_converted / restored / status changes are handled elsewhere
    // (useTrackedPlacement, SubscriptionTracker) — avoid double-counting here.
    expect(mapSuperwallEvent({ event: 'transactionComplete' } as any)).toBeNull()
    expect(mapSuperwallEvent({ event: 'paywallOpen' } as any)).toBeNull()
    expect(mapSuperwallEvent({ event: 'subscriptionStart' } as any)).toBeNull()
  })
})
