/**
 * SubscriptionTracker — headless bridge that mirrors the StoreKit subscription
 * status (store/subscriptionStore.ts) into PostHog. Renders nothing.
 *
 * Two outputs:
 *   - registers `plan` ('premium' | 'free') as a super-property so every event
 *     can be segmented by subscription state.
 *   - emits `subscription_status_changed` on a real transition (e.g. free →
 *     premium after a purchase, or premium → free on lapse/expiry), which the
 *     paywall funnel alone can't see (renewals/expiries happen off-paywall).
 *
 * The initial `UNKNOWN` state is ignored — we only act once StoreKit has
 * answered.
 *
 * Note: super-property registration is best-effort — it no-ops until analytics
 * consent + key are in place (see utils/analytics). The change event is the
 * authoritative signal; `plan` re-registers when consent or the status changes.
 */
import { useSettingsStore } from '@/store/settingsStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { ANALYTICS_EVENTS, register, track } from '@/utils/analytics'
import { useEffect, useRef } from 'react'

function planFor(status: 'ACTIVE' | 'INACTIVE'): 'premium' | 'free' {
  return status === 'ACTIVE' ? 'premium' : 'free'
}

export function SubscriptionTracker() {
  const status = useSubscriptionStore((s) => s.status)
  const consent = useSettingsStore((s) => s.analyticsConsent)
  // Last resolved status we acted on, so we only fire on genuine transitions.
  const prevStatusRef = useRef<'ACTIVE' | 'INACTIVE' | null>(null)

  useEffect(() => {
    if (status !== 'ACTIVE' && status !== 'INACTIVE') return // ignore UNKNOWN

    const plan = planFor(status)
    // Keep the super-property current on every resolved read.
    register({ plan })

    const prev = prevStatusRef.current
    if (prev !== null && prev !== status) {
      track(ANALYTICS_EVENTS.subscriptionStatusChanged, {
        plan,
        previous_plan: planFor(prev),
      })
    }
    prevStatusRef.current = status
    // A new yes starts with none of the earlier context (utils/analytics `reset`).
  }, [status, consent])

  return null
}
