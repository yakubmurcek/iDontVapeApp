import { beforeEach, describe, expect, it } from 'vitest'

import { useOnboardingHandoffStore } from '../store/onboardingHandoffStore'
import { usePaywallGateStore } from '../store/paywallGateStore'
import {
  GATE_REVEAL_DELAY_MS,
  decideGateAction,
  isDevGateBypass,
  isGateHostPath,
  revealDelayMs,
  shouldArmRecovery,
  shouldRedirectToGate,
  shouldReplayRoute,
  unlockedFromWall,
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

describe('shouldArmRecovery', () => {
  it('arms only while locked with nothing on screen', () => {
    expect(
      shouldArmRecovery({ isLocked: true, paywallPresented: false, paywallDeclined: false }),
    ).toBe(true)
  })

  it('stays off behind the wall, after "Not now", and once unlocked', () => {
    expect(
      shouldArmRecovery({ isLocked: true, paywallPresented: true, paywallDeclined: false }),
    ).toBe(false)
    expect(
      shouldArmRecovery({ isLocked: true, paywallPresented: false, paywallDeclined: true }),
    ).toBe(false)
    expect(
      shouldArmRecovery({ isLocked: false, paywallPresented: false, paywallDeclined: false }),
    ).toBe(false)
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

describe('shouldReplayRoute', () => {
  it('reopens the screen a locked user was headed to', () => {
    expect(shouldReplayRoute('/checkin')).toBe(true)
    expect(shouldReplayRoute('/settings')).toBe(true)
  })

  it('never reopens the plans after a purchase on the wall', () => {
    expect(shouldRedirectToGate('/plans', true)).toBe(true)
    expect(shouldReplayRoute('/plans')).toBe(false)
  })

  it('never reopens a stage sheet, whose path no longer says which stage', () => {
    expect(shouldReplayRoute('/stage')).toBe(false)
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

  it('retry re-opens the resolve path and bumps the token that re-reads StoreKit', () => {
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
  // (StoreKit never answered) must still reach the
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

  it('"Not now" keeps the app locked and turns the recovery timer off', () => {
    usePaywallGateStore.getState().presentWall('onboarding_complete')
    usePaywallGateStore.getState().markDeclined()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true)
    expect(state.paywallPresented).toBe(false)
    expect(state.paywallDeclined).toBe(true)
    expect(state.gateTimedOut).toBe(false)
  })

  it('"See plans" re-runs the gate and labels the next wall once', () => {
    usePaywallGateStore.getState().markResolved()
    usePaywallGateStore.getState().markDeclined()
    usePaywallGateStore.getState().seePlans()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(true)
    expect(state.paywallDeclined).toBe(false)
    expect(state.entitlementResolved).toBe(false) // the resolve effect runs again
    expect(usePaywallGateStore.getState().consumeReopen()).toBe(true)
    expect(usePaywallGateStore.getState().consumeReopen()).toBe(false)
  })

  it('presentWall remembers why the wall is up and ends a "Not now"', () => {
    usePaywallGateStore.getState().markDeclined()
    usePaywallGateStore.getState().presentWall('see_plans')
    const state = usePaywallGateStore.getState()
    expect(state.paywallPresented).toBe(true)
    expect(state.paywallDeclined).toBe(false)
    expect(state.wallTrigger).toBe('see_plans')
  })

  it('unlocking clears every wall state', () => {
    usePaywallGateStore.getState().presentWall('onboarding_complete')
    usePaywallGateStore.getState().unlock()
    const state = usePaywallGateStore.getState()
    expect(state.isLocked).toBe(false)
    expect(state.paywallPresented).toBe(false)
    expect(state.paywallDeclined).toBe(false)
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

describe('unlockedFromWall', () => {
  it('celebrates when the gate opens while the wall is up', () => {
    expect(unlockedFromWall(true, false)).toBe(true)
  })

  it('does not celebrate an unlock with no wall on screen', () => {
    expect(unlockedFromWall(false, false)).toBe(false)
  })

  it('does not celebrate while the app is still locked (declined, reopened)', () => {
    expect(unlockedFromWall(true, true)).toBe(false)
    expect(unlockedFromWall(false, true)).toBe(false)
  })
})
