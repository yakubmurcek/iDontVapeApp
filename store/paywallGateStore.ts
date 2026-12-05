import { create } from 'zustand'

/**
 * Shared state for the hard entry gate.
 *
 * Lives in a store rather than in `app/(main)/index.tsx` because the gate is a
 * property of *entering the app*, not of one screen. `app/(main)/_layout.tsx`
 * owns the logic (so it runs for every route in the group, including a deep
 * link straight to a modal) while the dashboard renders the blur overlay. Both
 * read the same lock from here.
 *
 * Deliberately NOT persisted: a cold start must re-resolve entitlement from
 * Superwall rather than trust a flag on disk, which an attacker could edit.
 * In-memory only means the worst case is re-locking, never a stale unlock.
 */
interface PaywallGateState {
  /**
   * Secure by default: `true` until entitlement positively resolves to ACTIVE
   * (or the wall's `feature` closure fires). Never initialise this to `false`.
   */
  isLocked: boolean
  /** True once we have acted on a definite ACTIVE/INACTIVE status. */
  entitlementResolved: boolean
  /**
   * Whether the wall is actually on screen right now. This — not
   * `entitlementResolved` — is what suppresses the recovery timer, because
   * "we decided to present" and "a paywall is up" are different things: a
   * presentation that never lands (offline, Superwall down, misconfigured
   * placement) would otherwise leave a fail-closed user staring at a spinner
   * with no retry and no restore, forever.
   */
  paywallPresented: boolean
  /** The recovery timeout elapsed with no wall on screen — recovery UI showing. */
  gateTimedOut: boolean
  /**
   * The user closed the wall without buying ("Not now"). The dashboard shows
   * the locked Today with "See plans" instead of a spinner, and the recovery
   * timer stays off. In memory like everything here, so the next cold start
   * shows the wall again.
   */
  paywallDeclined: boolean
  /**
   * Set by "See plans" so the wall it brings back is labelled `see_plans` in
   * analytics. Read-and-cleared when the placement is registered.
   */
  reopenRequested: boolean
  /** Bumped by `retry()` to re-run the resolve effect and re-query Superwall. */
  retryToken: number
  /**
   * Where a locked user was trying to go when the route guard bounced them to
   * the dashboard. Replayed once the gate unlocks, so a subscriber tapping a
   * "Daily Scan Ready" notification still lands on the scan screen.
   */
  pendingRoute: string | null
  /**
   * Why the gate is open. 'freeWindow' is temporary: the hook re-locks when
   * the 72 hour window ends, then the normal entitlement check runs.
   */
  unlockedBy: 'entitlement' | 'freeWindow' | 'dev' | null

  unlock: (reason?: 'entitlement' | 'freeWindow' | 'dev') => void
  /** Close a free-window unlock and re-run the entitlement check. */
  relock: () => void
  markResolved: () => void
  /** Driven by the placement's onPresent/onDismiss lifecycle callbacks. */
  setPaywallPresented: (presented: boolean) => void
  /** The wall closed on the user's "Not now" (see utils/paywallGate.ts isWallDeclined). */
  markDeclined: () => void
  /** "See plans" on the locked Today: run the gate again, which brings the wall back. */
  seePlans: () => void
  /** Read-and-clear, so only the wall "See plans" brought back carries its label. */
  consumeReopen: () => boolean
  markTimedOut: () => void
  retry: () => void
  setPendingRoute: (route: string | null) => void
  /** Read-and-clear, so a stashed route is replayed exactly once. */
  consumePendingRoute: () => string | null
  /** Test-only: restore the initial locked state. */
  reset: () => void
}

const initialState = {
  isLocked: true,
  entitlementResolved: false,
  paywallPresented: false,
  gateTimedOut: false,
  paywallDeclined: false,
  reopenRequested: false,
  retryToken: 0,
  pendingRoute: null,
  unlockedBy: null,
} as const

export const usePaywallGateStore = create<PaywallGateState>((set, get) => ({
  ...initialState,

  unlock: (reason = 'entitlement') =>
    set({
      isLocked: false,
      gateTimedOut: false,
      paywallDeclined: false,
      reopenRequested: false,
      entitlementResolved: true,
      unlockedBy: reason,
    }),

  relock: () =>
    set((state) => ({
      isLocked: true,
      unlockedBy: null,
      entitlementResolved: false,
      paywallPresented: false,
      gateTimedOut: false,
      paywallDeclined: false,
      reopenRequested: false,
      retryToken: state.retryToken + 1,
    })),

  markResolved: () => set({ entitlementResolved: true }),

  // A wall arriving late (slow network, after the recovery UI already showed)
  // clears the timeout state too, so the user isn't left with a stale error
  // sitting behind the paywall. A wall on screen also ends a "Not now", so the
  // See plans state never sits stale under a live paywall.
  setPaywallPresented: (presented) =>
    set(
      presented
        ? { paywallPresented: true, gateTimedOut: false, paywallDeclined: false }
        : { paywallPresented: false },
    ),

  markDeclined: () => set({ paywallPresented: false, paywallDeclined: true, gateTimedOut: false }),

  // Clearing `entitlementResolved` re-runs the resolve effect, which reads the
  // live entitlement: someone who bought meanwhile (another device, a late
  // Ask to Buy approval) is let in, anyone else gets the wall again. Never a
  // different or discounted offer after a close (App Review Guideline 5.6).
  seePlans: () =>
    set({
      paywallDeclined: false,
      reopenRequested: true,
      entitlementResolved: false,
      gateTimedOut: false,
    }),

  consumeReopen: () => {
    const reopen = get().reopenRequested
    if (reopen) set({ reopenRequested: false })
    return reopen
  },

  markTimedOut: () => set({ gateTimedOut: true }),

  // Clearing `entitlementResolved` is what lets the resolve effect run again;
  // the token bump is what makes the hook re-query Superwall (getEntitlements,
  // written back via setSubscriptionStatus). `paywallPresented` resets too, so
  // the recovery timer re-arms for the retry.
  retry: () =>
    set((state) => ({
      gateTimedOut: false,
      entitlementResolved: false,
      paywallPresented: false,
      paywallDeclined: false,
      retryToken: state.retryToken + 1,
    })),

  setPendingRoute: (route) => set({ pendingRoute: route }),

  consumePendingRoute: () => {
    const route = get().pendingRoute
    if (route !== null) set({ pendingRoute: null })
    return route
  },

  reset: () => set({ ...initialState }),
}))
