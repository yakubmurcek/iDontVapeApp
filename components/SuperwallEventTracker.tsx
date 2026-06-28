/**
 * SuperwallEventTracker — headless bridge that mirrors native Superwall SDK
 * events into PostHog. Renders nothing.
 *
 * Closes previously-dead purchase-funnel events by sourcing them from the SDK's
 * own signals (see utils/superwallAnalytics for the why):
 *   - freeTrialStart    → trial_started      (trial vs direct-purchase split)
 *   - transactionFail   → purchase_failed    (StoreKit failure visibility)
 *   - transactionAbandon→ purchase_abandoned (started purchase, bailed)
 *
 * `app_installed` is handled in utils/analyticsBootstrap, not here: Superwall's
 * native `appInstall` fires before consent and would be dropped by the gate.
 * Paywall conversion/restore (useTrackedPlacement) and subscription status
 * transitions (SubscriptionTracker) are owned elsewhere; mapSuperwallEvent
 * returns null for those to avoid double-counting. Must be a descendant of
 * <SuperwallProvider />.
 */
import { track } from '@/utils/analytics'
import { mapSuperwallEvent } from '@/utils/superwallAnalytics'
import { useSuperwallEvents, type SuperwallEventInfo } from 'expo-superwall'
import { useCallback } from 'react'

export function SuperwallEventTracker() {
  const onSuperwallEvent = useCallback((info: SuperwallEventInfo) => {
    const mapped = mapSuperwallEvent(info.event)
    if (mapped) track(mapped.event, mapped.properties)
  }, [])

  useSuperwallEvents({ onSuperwallEvent })

  return null
}
