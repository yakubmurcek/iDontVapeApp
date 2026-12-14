/**
 * usePaywallGate — the hard entry gate for the whole `(main)` group.
 *
 * Mounted ONCE, in `app/(main)/_layout.tsx`, so it runs for every route in the
 * group rather than for the dashboard alone. That placement is the security
 * property: the modal screens render no lock of their own, so a gate living
 * only in `index.tsx` was bypassable by anything that deep-linked past it (a
 * notification tap from a lapsed subscriber, a widget, a universal link).
 *
 * How it decides (entitlement comes from StoreKit 2, store/subscriptionStore.ts):
 *   - Gate on the *resolved entitlement*, every launch — never on a transient
 *     flag on disk.
 *   - ACTIVE unlocks without showing the wall.
 *   - INACTIVE shows the native wall (components/paywall/Paywall.tsx, drawn by
 *     GateOverlay on the dashboard). Only the status turning ACTIVE unlocks: a
 *     purchase or restore re-reads StoreKit and the effect below lets them in.
 *   - UNKNOWN waits. If it never resolves, `GATE_RESOLVE_TIMEOUT_MS` arms the
 *     recovery UI (retry + restore) so a real subscriber is never bricked.
 *   - "Not now" on the wall keeps the app locked and shows the locked Today
 *     with "See plans", which runs this check again and brings the same wall
 *     back. It never offers anything else, and it lasts until the next cold
 *     start, which shows the wall again.
 *
 * Free window: for the first 72 hours after onboarding (utils/quit.ts
 * FREE_WINDOW_HOURS) a non-subscriber is let in without the wall. When the
 * window ends (timer, or the next foreground) the gate re-locks and the normal
 * entitlement check above runs again.
 *
 * Errors fail CLOSED: a StoreKit read that fails changes nothing, so it can
 * never unlock. Real subscribers unlock from StoreKit's local entitlement
 * cache, which works offline, and the recovery UI covers the rest.
 */
import { useUserHydrated } from '@/hooks/useUserHydrated'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import {
  GATE_RESOLVE_TIMEOUT_MS,
  decideGateWithFreeWindow,
  isDevGateBypass,
  revealDelayMs,
  shouldArmRecovery,
} from '@/utils/paywallGate'
import { PAYWALL_NAME } from '@/utils/purchases'
import { freeWindowEndsAt, isInFreeWindow } from '@/utils/quit'
import { type Href, useRouter } from 'expo-router'
import { useCallback, useEffect, useRef } from 'react'
import { AppState } from 'react-native'

/** The one wall's analytics label (was the Superwall placement name). */
export const WALL_PLACEMENT = 'onboarding'

export function usePaywallGate() {
  const router = useRouter()
  const entitlement = useSubscriptionStore((state) => state.status)

  const isLocked = usePaywallGateStore((state) => state.isLocked)
  const entitlementResolved = usePaywallGateStore((state) => state.entitlementResolved)
  const paywallPresented = usePaywallGateStore((state) => state.paywallPresented)
  const paywallDeclined = usePaywallGateStore((state) => state.paywallDeclined)
  const retryToken = usePaywallGateStore((state) => state.retryToken)
  const unlock = usePaywallGateStore((state) => state.unlock)
  const markResolved = usePaywallGateStore((state) => state.markResolved)
  const markTimedOut = usePaywallGateStore((state) => state.markTimedOut)
  const presentWall = usePaywallGateStore((state) => state.presentWall)
  const unlockedBy = usePaywallGateStore((state) => state.unlockedBy)
  const relock = usePaywallGateStore((state) => state.relock)
  const onboardedAt = useUserStore((state) => state.onboardedAt)
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)
  const userHydrated = useUserHydrated()

  // The reveal timer is cleared only on unmount, so a later status re-emit
  // can't cancel an in-flight reveal.
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current)
    },
    [],
  )

  // The wall is native, so deciding to show it and it being on screen are the
  // same moment: `paywall_triggered` and `paywall_shown` fire together.
  const showWall = useCallback(
    (trigger: string) => {
      // The status may have resolved ACTIVE during the reveal beat.
      if (!usePaywallGateStore.getState().isLocked) return
      const props = { placement: WALL_PLACEMENT, trigger, paywall_name: PAYWALL_NAME }
      track(ANALYTICS_EVENTS.paywallTriggered, props)
      track(ANALYTICS_EVENTS.paywallShown, props)
      presentWall(trigger)
    },
    [presentWall],
  )

  // Resolve the gate once per session. `retry()` and "See plans" clear
  // `entitlementResolved`, which is what lets this run again.
  useEffect(() => {
    if (entitlementResolved) return
    if (isDevGateBypass(__DEV__, process.env.EXPO_PUBLIC_DEV_SKIP_PAYWALL)) {
      console.warn('[paywall] gate skipped: EXPO_PUBLIC_DEV_SKIP_PAYWALL=1 (dev only)')
      markResolved()
      unlock('dev')
      return
    }
    const action = decideGateWithFreeWindow(entitlement, {
      hydrated: userHydrated,
      onboarded: hasCompletedOnboarding,
      inFreeWindow: isInFreeWindow(onboardedAt),
    })
    if (action === 'wait') return
    markResolved()
    if (action === 'freeWindow') {
      unlock('freeWindow')
      return
    }

    // Cosmetic only: consuming the flag makes the ~1s reveal beat play once,
    // on the first entry right after onboarding, and never again.
    const justOnboarded = useOnboardingHandoffStore.getState().consume()

    if (action === 'unlock') {
      unlock()
      return
    }

    // Analytics only: tells the wall "See plans" brought back apart from the
    // one a launch shows.
    const trigger = usePaywallGateStore.getState().consumeReopen()
      ? 'see_plans'
      : 'onboarding_complete'
    revealTimerRef.current = setTimeout(() => showWall(trigger), revealDelayMs(justOnboarded))
  }, [
    entitlement,
    entitlementResolved,
    markResolved,
    unlock,
    showWall,
    userHydrated,
    onboardedAt,
    hasCompletedOnboarding,
  ])

  // A purchase, a restore or a late read that turns the status ACTIVE lets a
  // locked user in. The only way through the wall.
  useEffect(() => {
    if (isLocked && entitlementResolved && entitlement === 'ACTIVE') unlock('entitlement')
  }, [isLocked, entitlementResolved, entitlement, unlock])

  // A subscriber whose status resolved after the free-window decision (a
  // reinstall, a slow first read) is a subscriber: drop the countdown pill
  // and the relock at 72 h.
  useEffect(() => {
    if (unlockedBy === 'freeWindow' && entitlement === 'ACTIVE') unlock('entitlement')
  }, [unlockedBy, entitlement, unlock])

  // A subscription that ends while the app is open: only a real ACTIVE ->
  // INACTIVE change closes an entitlement unlock. The gate then runs again:
  // the free window if it is still open, else the wall.
  const previousEntitlement = useRef(entitlement)
  useEffect(() => {
    const was = previousEntitlement.current
    previousEntitlement.current = entitlement
    if (unlockedBy === 'entitlement' && was === 'ACTIVE' && entitlement === 'INACTIVE') relock()
  }, [unlockedBy, entitlement, relock])

  // Close the free window on time. iOS pauses JS timers in the background, so
  // the foreground check is what catches a user who comes back on day 4.
  useEffect(() => {
    if (unlockedBy !== 'freeWindow') return
    const closeIfOver = () => {
      if (!isInFreeWindow(onboardedAt)) relock()
    }
    const end = freeWindowEndsAt(onboardedAt)
    const timer = setTimeout(closeIfOver, Math.max(0, (end ?? 0) - Date.now()) + 1000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') closeIfOver()
    })
    return () => {
      clearTimeout(timer)
      sub.remove()
    }
  }, [unlockedBy, onboardedAt, relock])

  // Recovery timer — armed whenever we're locked with nothing on screen (the
  // status never resolved), so a real subscriber always gets Try again and
  // Restore instead of an endless spinner.
  useEffect(() => {
    if (!shouldArmRecovery({ isLocked, paywallPresented, paywallDeclined })) return
    const timer = setTimeout(markTimedOut, GATE_RESOLVE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [isLocked, paywallPresented, paywallDeclined, retryToken, markTimedOut])

  // Retry re-reads StoreKit. A failed read changes nothing (fail closed).
  useEffect(() => {
    if (retryToken === 0) return
    void useSubscriptionStore.getState().refresh()
  }, [retryToken])

  // Replay the route a locked user was bounced off, so a subscriber tapping a
  // notification still ends up on the screen it named.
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
  return { retry }
}
