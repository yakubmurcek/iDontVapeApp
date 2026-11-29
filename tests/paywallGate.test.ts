import { beforeEach, describe, expect, it } from 'vitest'

import type { Entitlement, EntitlementsInfo } from 'expo-superwall'

import { useOnboardingHandoffStore } from '../store/onboardingHandoffStore'
import { usePaywallGateStore } from '../store/paywallGateStore'
import {
  GATE_REVEAL_DELAY_MS,
  PAYWALL_WEEK_MS,
  decideGateAction,
  entitlementsToStatus,
  hasWeeklyPaywallCooldownElapsed,
  isDevGateBypass,
  isGateHostPath,
  revealDelayMs,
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

describe('hasWeeklyPaywallCooldownElapsed', () => {
  const NOW = 1_700_000_000_000

  it('allows the first vulnerable-moment wall before anything was shown', () => {
    expect(hasWeeklyPaywallCooldownElapsed(null, NOW)).toBe(true)
  })

  it('blocks for a full rolling week after a wall, shared across both placements', () => {
    expect(hasWeeklyPaywallCooldownElapsed(NOW - 1, NOW)).toBe(false)
    expect(hasWeeklyPaywallCooldownElapsed(NOW - PAYWALL_WEEK_MS + 1, NOW)).toBe(false)
  })

  it('opens again once seven full days have passed', () => {
    expect(hasWeeklyPaywallCooldownElapsed(NOW - PAYWALL_WEEK_MS, NOW)).toBe(true)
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
