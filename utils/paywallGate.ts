/**
 * Pure decision helpers for the hard entry gate.
 *
 * The gate itself is React state (see `hooks/usePaywallGate.ts`) but every
 * *decision* it makes lives here as a plain function, so the branching that
 * actually keeps non-subscribers out is unit-testable without a renderer.
 */
import type { SubscriptionStatus } from '@/utils/purchases'

/** StoreKit's resolved entitlement (store/subscriptionStore.ts), or `undefined`. */
export type EntitlementStatus = SubscriptionStatus | undefined

/**
 * What the gate should do for a given entitlement:
 * - `wait`    — status not resolved yet; stay locked, decide nothing.
 * - `unlock`  — entitled; let them in without registering a placement.
 * - `present` — not entitled; show the wall. Only a real entitlement unlocks.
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
 * Whether the 15 s recovery timer (Try again, Restore) may run: only while the
 * app is locked with nothing else on screen. The wall has its own Restore, and
 * after "Not now" the user chose the locked Today, so neither must turn into
 * "We couldn't check your subscription".
 */
export function shouldArmRecovery(state: {
  isLocked: boolean
  paywallPresented: boolean
  paywallDeclined: boolean
}): boolean {
  return state.isLocked && !state.paywallPresented && !state.paywallDeclined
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
 * The privacy screen (analytics switch, policy, "Reset all data") stays open
 * while locked: withdrawing consent and deleting data must not need a plan
 * (App Review 5.1.1(ii)).
 */
export function isOpenWhileLocked(pathname: string): boolean {
  return pathname === '/privacy' || pathname === '/(main)/privacy'
}

/**
 * True when a locked user is somewhere they must not be — any `(main)` route
 * other than the dashboard and the privacy screen (check-in, logs, sos, slip,
 * settings, plans).
 * These are modal/stack screens that render no lock of their own, so without
 * this guard a deep link (notification tap, widget, universal link) lands
 * straight inside the app.
 */
export function shouldRedirectToGate(pathname: string, isLocked: boolean): boolean {
  return isLocked && !isGateHostPath(pathname) && !isOpenWhileLocked(pathname)
}

/**
 * Whether to reopen the route a locked user was bounced off once they unlock.
 * Not the plans: the free days ended while they were open, the wall took over,
 * and whoever unlocks has just bought there. Not a stage either: the path has
 * lost which stage it was.
 */
export function shouldReplayRoute(pathname: string): boolean {
  return pathname !== '/plans' && pathname !== '/stage'
}

/**
 * How long the wall stays on screen after the app unlocks from it: the cloud
 * cheers, the plans drop away, then the wall fades into the app.
 */
export const CELEBRATION_MS = 1800

/**
 * The gate opened while the wall was on screen: a purchase, a restore or an
 * approved Ask to Buy. That moment gets the celebration; an unlock with no
 * wall up (launch, foreground re-read) does not.
 */
export function unlockedFromWall(wasShowingWall: boolean, isLocked: boolean): boolean {
  return wasShowingWall && !isLocked
}
