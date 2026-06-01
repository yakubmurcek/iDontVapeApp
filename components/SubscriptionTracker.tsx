/**
 * SubscriptionTracker — headless bridge that mirrors Superwall's subscription
 * status into PostHog. Renders nothing.
 *
 * Two outputs:
 *   - registers `plan` ('premium' | 'free') as a super-property so every event
 *     can be segmented by subscription state.
 *   - emits `subscription_status_changed` on a real transition (e.g. free →
 *     premium after a purchase, or premium → free on lapse/expiry), which the
 *     paywall funnel alone can't see (renewals/expiries happen off-paywall).
 *
 * The initial `UNKNOWN` state is ignored — we only act once Superwall has
 * resolved the status. Must be a descendant of <SuperwallProvider />.
 *
 * Note: super-property registration is best-effort — it no-ops until analytics
 * consent + key are in place (see utils/analytics). The change event is the
 * authoritative signal; `plan` re-registers on the next transition.
 */
import { ANALYTICS_EVENTS, register, track } from '@/utils/analytics'
import { useUser } from 'expo-superwall'
import { useEffect, useRef } from 'react'

function planFor(status: 'ACTIVE' | 'INACTIVE'): 'premium' | 'free' {
  return status === 'ACTIVE' ? 'premium' : 'free'
}

export function SubscriptionTracker() {
  const { subscriptionStatus } = useUser()
  // Last resolved status we acted on, so we only fire on genuine transitions.
  const prevStatusRef = useRef<'ACTIVE' | 'INACTIVE' | null>(null)

  useEffect(() => {
    const status = subscriptionStatus?.status
    if (status !== 'ACTIVE' && status !== 'INACTIVE') return // ignore UNKNOWN / unresolved

    const plan = planFor(status)
    const entitlementCount =
      status === 'ACTIVE' ? (subscriptionStatus.entitlements?.length ?? 0) : 0

    // Keep the super-property current on every resolved read.
    register({ plan })

    const prev = prevStatusRef.current
    if (prev !== null && prev !== status) {
      track(ANALYTICS_EVENTS.subscriptionStatusChanged, {
        plan,
        previous_plan: planFor(prev),
        entitlement_count: entitlementCount,
      })
    }
    prevStatusRef.current = status
  }, [subscriptionStatus])

  return null
}
