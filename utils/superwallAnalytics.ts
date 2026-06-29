/**
 * superwallAnalytics — pure mapping from native Superwall SDK events to our
 * PostHog analytics catalog.
 *
 * Why this exists: the purchase funnel events (`trial_started`,
 * `purchase_failed`, `purchase_abandoned`) cannot be derived from the paywall
 * *presentation* lifecycle (`usePlacement` / useTrackedPlacement). A
 * `PaywallResult` of type 'purchased' carries no trial flag, so
 * trial-vs-direct-purchase is indistinguishable there, and the presentation
 * `onError` callback fires for SDK/presentation errors — not StoreKit purchase
 * failures. The Superwall SDK instead emits dedicated native events
 * (`freeTrialStart`, `transactionFail`, `transactionAbandon`) that map cleanly
 * onto our catalog. This module is the pure, unit-testable translation;
 * SuperwallEventTracker is the thin runtime bridge.
 *
 * Note `app_installed` is deliberately NOT sourced here: Superwall's native
 * `appInstall` fires at first SDK configure, before analytics consent is
 * resolved, so it would always be dropped by the gate. It is emitted instead by
 * utils/analyticsBootstrap.trackInstallOnce (first consented session, latched).
 *
 * We also mirror ONLY events not already covered elsewhere:
 *   - paywall_converted / purchase_restored  → useTrackedPlacement (onDismiss)
 *   - subscription_status_changed            → SubscriptionTracker
 * Mirroring those here too would double-count. Everything unmapped returns null.
 */
import { ANALYTICS_EVENTS, type AnalyticsEvent, type AnalyticsProperties } from '@/utils/analytics'
import type { SuperwallEvent } from 'expo-superwall'

export interface MappedAnalyticsEvent {
  event: AnalyticsEvent
  properties?: AnalyticsProperties
}

/** Narrow accessor — SDK event members optionally carry a product / paywall. */
function productId(event: Extract<SuperwallEvent, { product: unknown }>): string | null {
  return (event.product as { productIdentifier?: string } | undefined)?.productIdentifier ?? null
}

function paywallName(event: { paywallInfo?: { name?: string } }): string | null {
  return event.paywallInfo?.name ?? null
}

/**
 * `transactionFail.error` is a raw StoreKit message — potentially long and
 * locale-dependent free text. The analytics layer's posture is "only derived
 * signals, never free text" (see utils/analytics), so we cap it to keep it a
 * bounded diagnostic dimension rather than leaking an unbounded string.
 */
const ERROR_MAX_LEN = 120
function failureReason(error: string | undefined): string | null {
  if (!error) return null
  return error.length > ERROR_MAX_LEN ? `${error.slice(0, ERROR_MAX_LEN)}…` : error
}

/**
 * Translate a native Superwall event into the analytics event we want to fire,
 * or null when this event has no catalog counterpart (or is owned by another
 * tracker). Pure — no side effects, safe to unit-test.
 */
export function mapSuperwallEvent(event: SuperwallEvent): MappedAnalyticsEvent | null {
  switch (event.event) {
    case 'freeTrialStart':
      return {
        event: ANALYTICS_EVENTS.trialStarted,
        properties: { product_id: productId(event), paywall_name: paywallName(event) },
      }

    case 'transactionFail':
      return {
        event: ANALYTICS_EVENTS.purchaseFailed,
        properties: { error: failureReason(event.error), paywall_name: paywallName(event) },
      }

    case 'transactionAbandon':
      return {
        event: ANALYTICS_EVENTS.purchaseAbandoned,
        properties: { product_id: productId(event), paywall_name: paywallName(event) },
      }

    default:
      return null
  }
}
