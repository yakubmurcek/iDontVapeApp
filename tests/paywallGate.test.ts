import { beforeEach, describe, expect, it } from 'vitest'

import type { Entitlement, EntitlementsInfo } from 'expo-superwall'

import { useOnboardingHandoffStore } from '../store/onboardingHandoffStore'
import { usePaywallGateStore } from '../store/paywallGateStore'
import {
  GATE_REVEAL_DELAY_MS,
  decideGateAction,
  entitlementsToStatus,
  isDevGateBypass,
  isDevGateDeclined,
  isGateHostPath,
  isWallDeclined,
  revealDelayMs,
  shouldArmRecovery,
  shouldRedirectToGate,
} from '../utils/paywallGate'

describe('isDevGateBypass', () => {
  it('never bypasses in a release bundle, even with the flag set', () => {
    expect(isDevGateBypass(false, '1')).toBe(false)
  })

  it('bypasses in development only when the flag is exactly "1"', () => {
    expect(isDevGateBypass(true, '1')).toBe(true)
    expect(isDevGateBypass(true, undefined)).toBe(false)
    expect(isDevGateBypass(true, 'true')).toBe(false)
  })
})

describe('isDevGateDeclined', () => {
  it('never closes the wall by code in a release bundle, even with the flag set', () => {
    expect(isDevGateDeclined(false, '1')).toBe(false)
  })

  it('closes it in development only when the flag is exactly "1"', () => {
    expect(isDevGateDeclined(true, '1')).toBe(true)
    expect(isDevGateDeclined(true, undefined)).toBe(false)
    expect(isDevGateDeclined(true, 'true')).toBe(false)
  })
})

describe('isWallDeclined', () => {
  it('reads a close without buying as "Not now"', () => {
    expect(isWallDeclined({ type: 'declined' }, 'manualClose')).toBe(true)
    // A close button on some SDK versions, and a close by code.
    expect(isWallDeclined({ type: 'declined' }, 'systemLogic')).toBe(true)
  })

  it('never sends a buyer to the plans, even if their entitlement lags', () => {
    expect(
      isWallDeclined({ type: 'purchased', productId: 'subscription_annual_1' }, 'systemLogic'),
    ).toBe(false)
    expect(isWallDeclined({ type: 'restored' }, 'systemLogic')).toBe(false)
  })

  it('does not count a wall that failed to load or made way for another paywall', () => {
    expect(isWallDeclined({ type: 'declined' }, 'webViewFailedToLoad')).toBe(false)
    expect(isWallDeclined({ type: 'declined' }, 'forNextPaywall')).toBe(false)
  })
})

describe('shouldArmRecovery', () => {
  const locked = { isLocked: true, paywallPresented: false, paywallDeclined: false }

  it('arms while locked with no wall on screen', () => {
    expect(shouldArmRecovery(locked)).toBe(true)
  })

  it('stays off after "Not now", so the answer never turns into an error', () => {
    expect(shouldArmRecovery({ ...locked, paywallDeclined: true })).toBe(false)
  })

  it('stays off behind a live wall and once unlocked', () => {
    expect(shouldArmRecovery({ ...locked, paywallPresented: true })).toBe(false)
    expect(shouldArmRecovery({ ...locked, isLocked: false })).toBe(false)
  })
})

describe('decideGateAction', () => {
  it('unlocks an entitled user without presenting a wall', () => {
    expect(decideGateAction('ACTIVE')).toBe('unlock')
  })

  it('presents the wall to a non-entitled user', () => {
    expect(decideGateAction('INACTIVE')).toBe('present')
  })

  it('waits while the status is UNKNOWN — never unlocks on an unresolved status', () => {
    expect(decideGateAction('UNKNOWN')).toBe('wait')
  })

  it('waits when the SDK has reported nothing yet', () => {
    expect(decideGateAction(undefined)).toBe('wait')
  })
})

describe('entitlementsToStatus', () => {
  const entitlement: Entitlement = { id: 'pro', type: 'SERVICE_LEVEL' }

  it('reads INACTIVE from empty entitlements', () => {
    const entitlements: EntitlementsInfo = { all: [], active: [], inactive: [] }
    expect(entitlementsToStatus(entitlements)).toEqual({ status: 'INACTIVE' })
  })

  it('reads ACTIVE and carries the entitlements forward', () => {
    const entitlements: EntitlementsInfo = {
      all: [entitlement],
      active: [entitlement],
      inactive: [],
    }
    expect(entitlementsToStatus(entitlements)).toEqual({
      status: 'ACTIVE',
      entitlements: [entitlement],
    })
  })
})

describe('revealDelayMs', () => {
  it('delays the wall for the one-shot reveal right after onboarding', () => {
    expect(revealDelayMs(true)).toBe(GATE_REVEAL_DELAY_MS)
  })

  it('shows the wall immediately on every later entry', () => {
    expect(revealDelayMs(false)).toBe(0)
  })
})

describe('route guard', () => {
  // usePathname() omits group segments, so (main)/index is '/'.
  it('treats the dashboard as the only route a locked user may sit on', () => {
    expect(isGateHostPath('/')).toBe(true)
    expect(isGateHostPath('/(main)')).toBe(true)
    expect(isGateHostPath('')).toBe(true)
    expect(isGateHostPath('/scan')).toBe(false)
  })

  it('redirects a locked user off every modal route in the group', () => {
    for (const path of ['/scan', '/logs', '/sos', '/relapse', '/settings', '/organ/lungs']) {
      expect(shouldRedirectToGate(path, true)).toBe(true)
    }
  })

  it('does not redirect a locked user off the dashboard itself', () => {
    expect(shouldRedirectToGate('/', true)).toBe(false)
  })

  it('leaves an unlocked user alone everywhere', () => {
    expect(shouldRedirectToGate('/scan', false)).toBe(false)
    expect(shouldRedirectToGate('/', false)).toBe(false)
  })
})

describe('usePaywallGateStore', () => {
  beforeEach(() => {
    usePaywallGateStore.getState().reset()
  })

  it('starts locked — secure by default on every cold start', () => {
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true)
    expect(state.entitlementResolved).toBe(false)
    expect(state.gateTimedOut).toBe(false)
    expect(state.paywallDeclined).toBe(false) // a cold start shows the wall again
    expect(state.reopenRequested).toBe(false)
  })

  it('unlock clears the lock, the timeout UI and marks the gate resolved', () => {
    usePaywallGateStore.getState().markTimedOut()
    usePaywallGateStore.getState().unlock()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(false)
    expect(state.gateTimedOut).toBe(false)
    expect(state.entitlementResolved).toBe(true)
  })

  it('retry re-opens the resolve path and bumps the token that re-queries Superwall', () => {
    usePaywallGateStore.getState().markResolved()
    usePaywallGateStore.getState().setPaywallPresented(true)
    usePaywallGateStore.getState().markTimedOut()

    usePaywallGateStore.getState().retry()

    const state = usePaywallGateStore.getState()
    expect(state.entitlementResolved).toBe(false) // lets the resolve effect run again
    expect(state.paywallPresented).toBe(false) // re-arms the recovery timer
    expect(state.gateTimedOut).toBe(false)
    expect(state.retryToken).toBe(1)
    expect(state.isLocked).toBe(true) // retry must never unlock by itself
  })

  // The recovery timer keys off "is a wall actually on screen", NOT "did we
  // decide to present one". Resolving INACTIVE and then failing to present
  // (offline, Superwall down, bad placement config) must still reach the
  // recovery UI — otherwise fail-closed means locked out with no way back.
  it('leaves the gate un-presented after resolving, so recovery can still arm', () => {
    usePaywallGateStore.getState().markResolved()
    const state = usePaywallGateStore.getState()
    expect(state.entitlementResolved).toBe(true)
    expect(state.paywallPresented).toBe(false)
  })

  it('a presented wall suppresses recovery and clears a stale timeout', () => {
    usePaywallGateStore.getState().markTimedOut()
    usePaywallGateStore.getState().setPaywallPresented(true)
    const state = usePaywallGateStore.getState()
    expect(state.paywallPresented).toBe(true)
    expect(state.gateTimedOut).toBe(false) // late-arriving wall clears the error
  })

  it('a dismissed wall re-arms recovery instead of stranding the user', () => {
    usePaywallGateStore.getState().setPaywallPresented(true)
    usePaywallGateStore.getState().setPaywallPresented(false)
    const state = usePaywallGateStore.getState()
    expect(state.paywallPresented).toBe(false)
    expect(state.isLocked).toBe(true)
  })

  it('"Not now" keeps the app locked and clears a pending error', () => {
    usePaywallGateStore.getState().markResolved()
    usePaywallGateStore.getState().setPaywallPresented(true)
    usePaywallGateStore.getState().markDeclined()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true)
    expect(state.paywallDeclined).toBe(true)
    expect(state.paywallPresented).toBe(false)
    expect(state.gateTimedOut).toBe(false)
    expect(state.entitlementResolved).toBe(true) // the wall does not jump straight back
  })

  it('"See plans" runs the gate again, still locked, labelled for analytics once', () => {
    usePaywallGateStore.getState().markResolved()
    usePaywallGateStore.getState().markDeclined()
    usePaywallGateStore.getState().seePlans()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true) // only a real entitlement unlocks
    expect(state.paywallDeclined).toBe(false) // re-arms recovery if the wall never lands
    expect(state.entitlementResolved).toBe(false) // lets the resolve effect run again
    expect(usePaywallGateStore.getState().consumeReopen()).toBe(true)
    expect(usePaywallGateStore.getState().consumeReopen()).toBe(false)
  })

  it('a wall on screen ends "Not now", so See plans never sits under a live paywall', () => {
    usePaywallGateStore.getState().markDeclined()
    usePaywallGateStore.getState().setPaywallPresented(true)
    expect(usePaywallGateStore.getState().paywallDeclined).toBe(false)
  })

  it('unlock, relock and retry all leave the "Not now" state', () => {
    const store = usePaywallGateStore.getState()
    store.markDeclined()
    store.seePlans()
    store.markDeclined()
    store.unlock()
    expect(usePaywallGateStore.getState().paywallDeclined).toBe(false)
    expect(usePaywallGateStore.getState().reopenRequested).toBe(false)

    store.relock()
    store.markDeclined()
    store.seePlans()
    store.relock()
    expect(usePaywallGateStore.getState().paywallDeclined).toBe(false)
    expect(usePaywallGateStore.getState().reopenRequested).toBe(false)

    store.markDeclined()
    store.retry()
    expect(usePaywallGateStore.getState().paywallDeclined).toBe(false)
  })

  it('retry bumps a distinct token each time so repeated attempts re-fire', () => {
    usePaywallGateStore.getState().retry()
    usePaywallGateStore.getState().retry()
    expect(usePaywallGateStore.getState().retryToken).toBe(2)
  })

  it('replays a stashed route exactly once', () => {
    usePaywallGateStore.getState().setPendingRoute('/scan')
    expect(usePaywallGateStore.getState().consumePendingRoute()).toBe('/scan')
    expect(usePaywallGateStore.getState().consumePendingRoute()).toBeNull()
  })

  it('reset returns to the locked initial state', () => {
    usePaywallGateStore.getState().unlock()
    usePaywallGateStore.getState().setPendingRoute('/logs')
    usePaywallGateStore.getState().reset()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true)
    expect(state.pendingRoute).toBeNull()
    expect(state.retryToken).toBe(0)
  })
})

describe('useOnboardingHandoffStore', () => {
  beforeEach(() => {
    useOnboardingHandoffStore.setState({ justCompletedOnboarding: false })
  })

  it('defaults to false so a cold start never claims a fresh onboarding', () => {
    expect(useOnboardingHandoffStore.getState().justCompletedOnboarding).toBe(false)
  })

  it('consume is one-shot — the reveal beat plays once, not on every re-entry', () => {
    useOnboardingHandoffStore.getState().markJustCompletedOnboarding()
    expect(useOnboardingHandoffStore.getState().consume()).toBe(true)
    expect(useOnboardingHandoffStore.getState().consume()).toBe(false)
    expect(useOnboardingHandoffStore.getState().justCompletedOnboarding).toBe(false)
  })
})

describe('decideGateWithFreeWindow', () => {
  it('lets a subscriber in as a subscriber, free window or not', async () => {
    const { decideGateWithFreeWindow } = await import('../utils/paywallGate')
    expect(
      decideGateWithFreeWindow('ACTIVE', { hydrated: false, onboarded: true, inFreeWindow: true }),
    ).toBe('unlock')
  })

  it('lets a non-subscriber in free inside the window, even with status unknown', async () => {
    const { decideGateWithFreeWindow } = await import('../utils/paywallGate')
    expect(
      decideGateWithFreeWindow('INACTIVE', { hydrated: true, onboarded: true, inFreeWindow: true }),
    ).toBe('freeWindow')
    expect(
      decideGateWithFreeWindow('UNKNOWN', { hydrated: true, onboarded: true, inFreeWindow: true }),
    ).toBe('freeWindow')
  })

  it('waits for the profile before deciding, so the wall never flashes', async () => {
    const { decideGateWithFreeWindow } = await import('../utils/paywallGate')
    expect(
      decideGateWithFreeWindow('INACTIVE', {
        hydrated: false,
        onboarded: true,
        inFreeWindow: false,
      }),
    ).toBe('wait')
  })

  it('never shows the wall to someone without a profile', async () => {
    const { decideGateWithFreeWindow } = await import('../utils/paywallGate')
    expect(
      decideGateWithFreeWindow('INACTIVE', {
        hydrated: true,
        onboarded: false,
        inFreeWindow: false,
      }),
    ).toBe('wait')
  })

  it('shows the wall after the window', async () => {
    const { decideGateWithFreeWindow } = await import('../utils/paywallGate')
    expect(
      decideGateWithFreeWindow('INACTIVE', {
        hydrated: true,
        onboarded: true,
        inFreeWindow: false,
      }),
    ).toBe('present')
    expect(
      decideGateWithFreeWindow('UNKNOWN', { hydrated: true, onboarded: true, inFreeWindow: false }),
    ).toBe('wait')
  })
})
