/**
 * Pure decision helpers for the hard entry gate.
 *
 * The gate itself is React state (see `hooks/usePaywallGate.ts`) but every
 * *decision* it makes lives here as a plain function, so the branching that
 * actually keeps non-subscribers out is unit-testable without a renderer.
 */
import type { EntitlementsInfo, SubscriptionStatus } from 'expo-superwall'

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
