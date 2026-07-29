/**
 * usePaywallGate — the hard entry gate for the whole `(main)` group.
 *
 * Mounted ONCE, in `app/(main)/_layout.tsx`, so it runs for every route in the
 * group rather than for the dashboard alone. That placement is the security
 * property: `scan`, `logs`, `sos`, `relapse`, `settings` and `organ/[id]` are
 * modal screens that render no lock of their own, so a gate living only in
 * `index.tsx` was bypassable by anything that deep-linked past it (a
 * notification tap from a lapsed subscriber, a widget, a universal link).
 *
 * How it decides:
 *   - Gate on Superwall's *resolved entitlement*, every launch — never on a
 *     transient in-memory flag. (That was the original bypass: force-quit at
 *     the wall, reopen, and the flag was back to false.)
 *   - ACTIVE (including a cached/offline ACTIVE) unlocks without registering
 *     the placement, so subscribers never see the wall and their reopens don't
 *     pollute the onboarding funnel.
 *   - INACTIVE presents the Gated `onboarding` wall. Only its `feature`
 *     closure — which Superwall runs solely when the user is allowed through —
 *     unlocks.
 *   - UNKNOWN waits. If it never resolves, `GATE_RESOLVE_TIMEOUT_MS` arms the
 *     recovery UI (retry + restore) so a real subscriber offline on a fresh
 *     install isn't bricked behind a spinner.
 *
 * Errors fail CLOSED: an SDK/registration failure must not unlock, or a
 * non-subscriber could force one (launch in airplane mode) to slip past. That
 * traps no legitimate user — real subscribers unlock from the cached ACTIVE
 * entitlement, and the recovery UI covers the pathological case.
 */
import { PAYWALL_PLACEMENTS } from '@/constants/paywallPlacements'
import { useTrackedPlacement } from '@/hooks/useTrackedPlacement'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { GATE_RESOLVE_TIMEOUT_MS, decideGateAction, revealDelayMs } from '@/utils/paywallGate'
import { type Href, useRouter } from 'expo-router'
import { useSuperwall, useUser } from 'expo-superwall'
import { useCallback, useEffect, useRef } from 'react'

export function usePaywallGate() {
  const router = useRouter()
  const { subscriptionStatus, refresh } = useUser()
  const entitlement = subscriptionStatus?.status

  const isLocked = usePaywallGateStore((state) => state.isLocked)
  const entitlementResolved = usePaywallGateStore((state) => state.entitlementResolved)
  const retryToken = usePaywallGateStore((state) => state.retryToken)
  const unlock = usePaywallGateStore((state) => state.unlock)
  const markResolved = usePaywallGateStore((state) => state.markResolved)
  const markTimedOut = usePaywallGateStore((state) => state.markTimedOut)

  const onGateError = useCallback((err: unknown) => {
    if (__DEV__) console.warn('[paywall] gate error (staying locked):', err)
  }, [])

  const { registerPlacement } = useTrackedPlacement({ onError: onGateError })

  // The reveal timer is cleared only on unmount, so a later subscriptionStatus
  // re-emit can't cancel an in-flight reveal.
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current)
    },
    [],
  )

  // Resolve the gate once per session. `retry()` clears `entitlementResolved`,
  // which is what lets this run again.
  useEffect(() => {
    if (entitlementResolved) return
    const action = decideGateAction(entitlement)
    if (action === 'wait') return
    markResolved()

    // Cosmetic only: consuming the flag makes the ~1s reveal beat play once,
    // on the first entry right after onboarding, and never again.
    const justOnboarded = useOnboardingHandoffStore.getState().consume()

    if (action === 'unlock') {
      unlock()
      return
    }

    revealTimerRef.current = setTimeout(() => {
      void registerPlacement({
        placement: PAYWALL_PLACEMENTS.onboarding,
        trigger: 'onboarding_complete',
        feature: unlock,
      }).catch(onGateError) // fail-closed on a throw that bypasses onError
    }, revealDelayMs(justOnboarded))
  }, [entitlement, entitlementResolved, markResolved, onGateError, registerPlacement, unlock])

  // Recovery timer — armed ONLY while the status is unresolved. Keying it on
  // `entitlementResolved` (not merely on `isLocked`) is what stops it firing
  // behind a displayed paywall, where "unable to verify your subscription"
  // would be both wrong and alarming.
  useEffect(() => {
    if (!isLocked || entitlementResolved) return
    const timer = setTimeout(markTimedOut, GATE_RESOLVE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [isLocked, entitlementResolved, retryToken, markTimedOut])

  // Retry has to actually re-query Superwall — resetting local state alone left
  // the user restarting the same countdown forever whenever status was stuck.
  useEffect(() => {
    if (retryToken === 0) return
    void refresh().catch(onGateError)
  }, [retryToken, refresh, onGateError])

  // Replay the route a locked user was bounced off, so a subscriber tapping a
  // "Daily Scan Ready" notification still ends up on the scan screen.
  useEffect(() => {
    if (isLocked) return
    const pending = usePaywallGateStore.getState().consumePendingRoute()
    if (pending) router.push(pending as Href)
  }, [isLocked, router])

  return { isLocked }
}

/**
 * Recovery actions for the timed-out gate UI. Effect-free, so the dashboard can
 * call it without duplicating the gate that `(main)/_layout.tsx` already runs.
 */
export function useGateRecoveryActions() {
  const retry = usePaywallGateStore((state) => state.retry)
  const restorePurchases = useSuperwall((state) => state.restorePurchases)

  const restore = useCallback(async () => {
    try {
      const result = await restorePurchases()
      // A successful restore flips entitlement server-side; re-running the
      // resolve path is what turns that into an unlock.
      if (result.result === 'restored') retry()
      return result
    } catch (err) {
      if (__DEV__) console.warn('[paywall] restore failed:', err)
      return null
    }
  }, [restorePurchases, retry])

  return { retry, restore }
}
