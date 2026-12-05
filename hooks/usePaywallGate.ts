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
 *     closure (which also fires on skipped presentations) can unlock, and it
 *     does so only once an actual entitlement backs the request (`grantAccess`).
 *   - UNKNOWN waits. If it never resolves, `GATE_RESOLVE_TIMEOUT_MS` arms the
 *     recovery UI (retry + restore) so a real subscriber offline on a fresh
 *     install isn't bricked behind a spinner.
 *   - "Not now" (the wall closed without buying, see `isWallDeclined`) keeps
 *     the app locked and shows the locked Today with "See plans", which runs
 *     this check again and brings the same wall back. It never offers anything
 *     else, and it lasts until the next cold start, which shows the wall again.
 *
 * Free window: for the first 72 hours after onboarding (utils/quit.ts
 * FREE_WINDOW_HOURS) a non-subscriber is let in without the placement being
 * registered. When the window ends (timer, or the next foreground) the gate
 * re-locks and the normal entitlement check above runs again.
 *
 * Errors fail CLOSED: an SDK/registration failure must not unlock, or a
 * non-subscriber could force one (launch in airplane mode) to slip past. That
 * traps no legitimate user — real subscribers unlock from the cached ACTIVE
 * entitlement, and the recovery UI covers the pathological case.
 */
import { PAYWALL_PLACEMENTS } from '@/constants/paywallPlacements'
import { useTrackedPlacement } from '@/hooks/useTrackedPlacement'
import { useUserHydrated } from '@/hooks/useUserHydrated'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useUserStore } from '@/store/userStore'
import {
  DEV_DECLINE_DELAY_MS,
  GATE_RESOLVE_TIMEOUT_MS,
  decideGateWithFreeWindow,
  entitlementsToStatus,
  isDevGateBypass,
  isDevGateDeclined,
  isWallDeclined,
  revealDelayMs,
  shouldArmRecovery,
} from '@/utils/paywallGate'
import { freeWindowEndsAt, isInFreeWindow } from '@/utils/quit'
import { type Href, useRouter } from 'expo-router'
import { useSuperwall, useSuperwallStore, useUser } from 'expo-superwall'
import { useCallback, useEffect, useRef } from 'react'
import { AppState } from 'react-native'

export function usePaywallGate() {
  const router = useRouter()
  const { subscriptionStatus, getEntitlements, setSubscriptionStatus } = useUser()
  const entitlement = subscriptionStatus?.status

  const isLocked = usePaywallGateStore((state) => state.isLocked)
  const entitlementResolved = usePaywallGateStore((state) => state.entitlementResolved)
  const paywallPresented = usePaywallGateStore((state) => state.paywallPresented)
  const paywallDeclined = usePaywallGateStore((state) => state.paywallDeclined)
  const retryToken = usePaywallGateStore((state) => state.retryToken)
  const unlock = usePaywallGateStore((state) => state.unlock)
  const markResolved = usePaywallGateStore((state) => state.markResolved)
  const markTimedOut = usePaywallGateStore((state) => state.markTimedOut)
  const setPaywallPresented = usePaywallGateStore((state) => state.setPaywallPresented)
  const markDeclined = usePaywallGateStore((state) => state.markDeclined)
  const unlockedBy = usePaywallGateStore((state) => state.unlockedBy)
  const relock = usePaywallGateStore((state) => state.relock)
  const onboardedAt = useUserStore((state) => state.onboardedAt)
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)
  const userHydrated = useUserHydrated()

  const dismissWall = useSuperwall((state) => state.dismiss)

  const onGateError = useCallback((err: unknown) => {
    if (__DEV__) console.warn('[paywall] gate error (staying locked):', err)
  }, [])

  // Dev only (EXPO_PUBLIC_DEV_GATE_DECLINED=1): close the first wall of the
  // session by code, so it takes the same onDismiss path as a "Not now" tap
  // while the Superwall paywall has no close button yet. The wall that
  // "See plans" brings back stays up.
  const devDeclineDoneRef = useRef(false)
  const devDeclineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeWallForDev = useCallback(() => {
    if (!isDevGateDeclined(__DEV__, process.env.EXPO_PUBLIC_DEV_GATE_DECLINED)) return
    if (devDeclineDoneRef.current) return
    devDeclineDoneRef.current = true
    devDeclineTimerRef.current = setTimeout(() => {
      dismissWall().catch(onGateError)
    }, DEV_DECLINE_DELAY_MS)
  }, [dismissWall, onGateError])

  const { registerPlacement } = useTrackedPlacement({
    onError: onGateError,
    // Track whether the wall is genuinely on screen — that, not our intent to
    // show it, is what the recovery timer keys off. "Not now" leaves the user
    // on the locked Today with "See plans" and no timer. Any other close (a
    // purchase or restore grantAccess could not confirm, a wall that failed to
    // load) re-arms recovery rather than stranding the user on a blurred
    // screen with no controls.
    onPresent: () => {
      setPaywallPresented(true)
      closeWallForDev()
    },
    onDismiss: (info, result) => {
      if (__DEV__) console.info('[paywall] wall closed:', result.type, info.closeReason)
      if (isWallDeclined(result, info.closeReason)) markDeclined()
      else setPaywallPresented(false)
    },
  })

  // The reveal timer is cleared only on unmount, so a later subscriptionStatus
  // re-emit can't cancel an in-flight reveal.
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current)
      if (devDeclineTimerRef.current) clearTimeout(devDeclineTimerRef.current)
    },
    [],
  )

  // The `feature` closure runs on EVERY skipped presentation too (holdout,
  // noAudienceMatch, placementNotFound, paywallNotAvailable), with no purchase
  // behind it. Unlocking unconditionally would hand free users the whole app.
  // So access is granted only off a real entitlement: trust the live status when
  // it already reads ACTIVE, otherwise re-sync from Superwall (the SDK's own
  // syncSubscriptionStatus pattern). That re-sync also rescues a buyer whose
  // status event races this promise instead of bricking them behind the wall.
  const grantAccess = useCallback(async () => {
    try {
      if (useSuperwallStore.getState().subscriptionStatus.status === 'ACTIVE') {
        unlock()
        return
      }
      const status = entitlementsToStatus(await getEntitlements())
      if (status.status === 'ACTIVE') {
        await setSubscriptionStatus(status)
        unlock()
      }
      // No entitlements (INACTIVE): stay locked, fail-closed like every error path.
    } catch (err) {
      onGateError(err)
    }
  }, [getEntitlements, onGateError, setSubscriptionStatus, unlock])

  // Resolve the gate once per session. `retry()` clears `entitlementResolved`,
  // which is what lets this run again.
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

    revealTimerRef.current = setTimeout(() => {
      void registerPlacement({
        placement: PAYWALL_PLACEMENTS.onboarding,
        trigger,
        feature: () => {
          void grantAccess()
        },
      }).catch(onGateError) // fail-closed on a throw that bypasses onError
    }, revealDelayMs(justOnboarded))
  }, [
    entitlement,
    entitlementResolved,
    markResolved,
    onGateError,
    registerPlacement,
    unlock,
    grantAccess,
    userHydrated,
    onboardedAt,
    hasCompletedOnboarding,
  ])

  // A subscriber whose status resolved after the free-window decision (a
  // reinstall, a slow first read) is a subscriber: drop the countdown pill
  // and the relock at 72 h.
  useEffect(() => {
    if (unlockedBy === 'freeWindow' && entitlement === 'ACTIVE') unlock('entitlement')
  }, [unlockedBy, entitlement, unlock])

  // A subscription that ends while the app is open: only a real ACTIVE ->
  // INACTIVE change from the SDK closes an entitlement unlock. (A fresh buyer
  // can be unlocked by grantAccess while the JS status still reads INACTIVE,
  // before the ACTIVE event lands; that must not relock.) The gate then runs
  // again: the free window if it is still open, else the wall.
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

  // Recovery timer — armed whenever we're locked with no wall on screen, and
  // suppressed once one is actually presented (so it can't fire behind a live
  // paywall, where "unable to verify your subscription" would be both wrong and
  // alarming). Keying it on presentation rather than on `entitlementResolved`
  // covers the case that guard missed: entitlement resolves INACTIVE, we try to
  // present, and the presentation never lands. Fail-closed is correct there, but
  // without this the user is locked out with no retry and no restore — including
  // a real subscriber whose receipt hasn't synced yet. After "Not now" it stays
  // off: the user chose the locked Today, and "See plans" re-arms it.
  useEffect(() => {
    if (!shouldArmRecovery({ isLocked, paywallPresented, paywallDeclined })) return
    const timer = setTimeout(markTimedOut, GATE_RESOLVE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [isLocked, paywallPresented, paywallDeclined, retryToken, markTimedOut])

  // Retry has to actually re-query Superwall. Resetting local state alone left
  // the user restarting the same countdown forever, and `refresh()` only re-reads
  // cached user attributes: it never touches subscriptionStatus, which moves
  // solely on the native status event. So re-fetch entitlements and write them
  // back as the status (the SDK's own syncSubscriptionStatus pattern); writing
  // INACTIVE when nothing comes back keeps the gate fail-closed offline.
  useEffect(() => {
    if (retryToken === 0) return
    const syncStatus = async () => {
      try {
        // Accepted tradeoff: native getEntitlements is a local read, so offline it
        // returns an empty set and this writes INACTIVE. That downgrades UNKNOWN to
        // INACTIVE and suppresses the recovery timer for exactly the
        // offline-subscriber case this path exists for. Fail-closed is deliberate:
        // "unknown" must never read as entitled, and the subscriber can retry once
        // they are back online.
        const next = entitlementsToStatus(await getEntitlements())
        // An empty local read (offline) must not take a known subscriber back
        // to INACTIVE and put the wall over an unlocked app (Restore in
        // Settings runs this path). Expiry still arrives through the SDK's own
        // status event.
        const current = useSuperwallStore.getState().subscriptionStatus.status
        if (current === 'ACTIVE' && next.status !== 'ACTIVE') return
        await setSubscriptionStatus(next)
      } catch (err) {
        onGateError(err)
      }
    }
    void syncStatus()
  }, [retryToken, getEntitlements, setSubscriptionStatus, onGateError])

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
      // The native bridge resolves this promise even on failure (RestorationResult
      // is non-throwing: "restored" | "failed"), so genuine failures arrive as a
      // resolved value, never a rejection; only "restored" counts as success and
      // everything else reports null to the caller. Either outcome re-syncs the
      // gate: the round trip may have moved server state, and only a fresh
      // getEntitlements tells us which side we are on.
      retry()
      return result.result === 'restored' ? result : null
    } catch (err) {
      if (__DEV__) console.warn('[paywall] restore failed:', err)
      return null
    }
  }, [restorePurchases, retry])

  return { retry, restore }
}
