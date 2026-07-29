import { beforeEach, describe, expect, it } from 'vitest'

import { useOnboardingHandoffStore } from '../store/onboardingHandoffStore'
import { usePaywallGateStore } from '../store/paywallGateStore'
import {
  GATE_REVEAL_DELAY_MS,
  decideGateAction,
  isGateHostPath,
  revealDelayMs,
  shouldRedirectToGate,
} from '../utils/paywallGate'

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
    usePaywallGateStore.getState().markTimedOut()

    usePaywallGateStore.getState().retry()

    const state = usePaywallGateStore.getState()
    expect(state.entitlementResolved).toBe(false) // lets the resolve effect run again
    expect(state.gateTimedOut).toBe(false)
    expect(state.retryToken).toBe(1)
    expect(state.isLocked).toBe(true) // retry must never unlock by itself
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
