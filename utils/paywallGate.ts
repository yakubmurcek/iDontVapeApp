/**
 * Pure decision helpers for the hard entry gate.
 *
 * The gate itself is React state (see `hooks/usePaywallGate.ts`) but every
 * *decision* it makes lives here as a plain function, so the branching that
 * actually keeps non-subscribers out is unit-testable without a renderer.
 */
import type {
  EntitlementsInfo,
  PaywallCloseReason,
  PaywallResult,
  SubscriptionStatus,
} from 'expo-superwall'

/** Superwall's resolved entitlement, or `undefined` before the SDK reports one. */
export type EntitlementStatus = 'ACTIVE' | 'INACTIVE' | 'UNKNOWN' | undefined

/**
 * What the gate should do for a given entitlement:
 * - `wait`    — status not resolved yet; stay locked, decide nothing.
 * - `unlock`  — entitled; let them in without registering a placement.
 * - `present` — not entitled; slide the Gated wall up. Only its `feature`
 *               closure unlocks.
 */
export type GateAction = 'wait' | 'unlock' | 'present'

/** The "see it, can't touch it" reveal beat, played once right after onboarding. */
export const GATE_REVEAL_DELAY_MS = 1000

/**
 * How long to sit on an unresolved (`UNKNOWN`) status before showing the
 * recovery UI. Only ever armed while the status is unresolved — once the gate
 * resolves, a displayed paywall must not trip it (that would render a bogus
 * "unable to verify your subscription" behind the wall).
 */
export const GATE_RESOLVE_TIMEOUT_MS = 15000

/**
 * Local development only: skip the hard gate so the simulator loop can reach
 * every screen without a sandbox purchase. Both conditions are required.
 * `__DEV__` is false in every release bundle, so a stray
 * `EXPO_PUBLIC_DEV_SKIP_PAYWALL` in an EAS environment can never ship a free app.
 */
export function isDevGateBypass(isDev: boolean, flag: string | undefined): boolean {
  return isDev && flag === '1'
}

/**
 * Local development only: close the wall by code a moment after it first
 * appears in a session, through the same dismiss path a "Not now" tap takes.
 * It lets the simulator reach the locked Today with "See plans" while the
 * Superwall paywall has no close button yet. Same two conditions as the
 * bypass above, so release bundles ignore `EXPO_PUBLIC_DEV_GATE_DECLINED`.
 */
export function isDevGateDeclined(isDev: boolean, flag: string | undefined): boolean {
  return isDev && flag === '1'
}

/** How long the dev flag above leaves the wall up before closing it. */
export const DEV_DECLINE_DELAY_MS = 1500

/**
 * True when a closed wall is the user's "Not now", the one case where the
 * gate shows the locked Today with "See plans". A purchase or restore keeps
 * the older path (grantAccess decides; the recovery UI covers a miss), so a
 * buyer whose entitlement lags is never sent back to the plans. A wall that
 * failed to load, or closed to make way for another paywall, is not an answer
 * from the user either.
 */
export function isWallDeclined(result: PaywallResult, closeReason: PaywallCloseReason): boolean {
  return (
    result.type === 'declined' &&
    closeReason !== 'webViewFailedToLoad' &&
    closeReason !== 'forNextPaywall'
  )
}

/**
 * Whether the recovery timer may run: locked, no wall on screen, and no
 * "Not now" from the user. After "Not now" they sit on the locked Today by
 * choice; a timer there would turn their answer into a false "we couldn't
 * check your subscription" error 15 seconds later.
 */
export function shouldArmRecovery(gate: {
  isLocked: boolean
  paywallPresented: boolean
  paywallDeclined: boolean
}): boolean {
  return gate.isLocked && !gate.paywallPresented && !gate.paywallDeclined
}

export type GateDecision = GateAction | 'freeWindow'

/**
 * The full decision including the 72 hour free window: a subscriber always
 * unlocks as a subscriber; anyone else inside the window gets in free; before
 * the profile has loaded we wait rather than flash the wall.
 */
export function decideGateWithFreeWindow(
  status: EntitlementStatus,
  profile: { hydrated: boolean; onboarded: boolean; inFreeWindow: boolean },
): GateDecision {
  const action = decideGateAction(status)
  if (action === 'unlock') return 'unlock'
  // No profile yet (fresh install deep link, or right after a data reset):
  // the layout sends them to onboarding; never put the wall over it.
  if (!profile.hydrated || !profile.onboarded) return 'wait'
  if (profile.inFreeWindow) return 'freeWindow'
  return action
}

export function decideGateAction(status: EntitlementStatus): GateAction {
  if (status === 'ACTIVE') return 'unlock'
  if (status === 'INACTIVE') return 'present'
  return 'wait' // UNKNOWN or not yet reported
}

/**
 * Map a fresh `getEntitlements()` read onto the status payload the SDK expects
 * back from `setSubscriptionStatus()`: ACTIVE carries the entitlements it is
 * backed by, anything else reads INACTIVE. Both gate paths that re-query
 * Superwall (grantAccess and retry) write through this, so "what counts as
 * entitled" has exactly one definition.
 */
export function entitlementsToStatus(entitlements: EntitlementsInfo): SubscriptionStatus {
  if (entitlements.active.length > 0) {
    return { status: 'ACTIVE', entitlements: entitlements.active }
  }
  return { status: 'INACTIVE' }
}

/** Cosmetic only — the delay before the wall slides up over the locked screen. */
export function revealDelayMs(justOnboarded: boolean): number {
  return justOnboarded ? GATE_REVEAL_DELAY_MS : 0
}

/**
 * The dashboard is the only `(main)` route that renders the lock overlay, so it
 * is the only one a locked user may sit on. `usePathname()` omits group
 * segments, so `app/(main)/index.tsx` is `/` — the other spellings are accepted
 * defensively so a router change can't silently open the gate.
 */
export function isGateHostPath(pathname: string): boolean {
  return pathname === '/' || pathname === '' || pathname === '/(main)'
}

/**
 * True when a locked user is somewhere they must not be — any `(main)` route
 * other than the dashboard (scan, logs, sos, relapse, settings, organ/[id]).
 * These are modal/stack screens that render no lock of their own, so without
 * this guard a deep link (notification tap, widget, universal link) lands
 * straight inside the app.
 */
export function shouldRedirectToGate(pathname: string, isLocked: boolean): boolean {
  return isLocked && !isGateHostPath(pathname)
}
