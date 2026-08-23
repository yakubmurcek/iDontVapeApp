import { describe, expect, it, vi } from 'vitest'

import { splitTrackedArgs } from '../hooks/useTrackedPlacement'

// The hook module imports posthog-react-native (via utils/analytics) and
// expo-superwall at load. Mock both so they can load under node; only the pure
// splitTrackedArgs helper is under test here.
vi.mock('posthog-react-native', () => ({ default: class {} }))
vi.mock('expo-superwall', () => ({
  usePlacement: () => ({ registerPlacement: vi.fn(), state: { status: 'idle' } }),
}))

describe('splitTrackedArgs', () => {
  it('keeps only SDK-native keys in the Superwall leg', () => {
    const feature = () => {}
    const { superwallArgs } = splitTrackedArgs({
      placement: 'campaign_trigger',
      params: { day: 3 },
      feature,
      trigger: 'dashboard_day3',
      analyticsParams: { streak_days: 3 },
    })
    // placement / params / feature are the whole RegisterPlacementArgs surface;
    // anything else must have been split off before rawRegister() runs.
    expect(Object.keys(superwallArgs).sort()).toEqual(['feature', 'params', 'placement'])
    expect(superwallArgs).toEqual({
      placement: 'campaign_trigger',
      params: { day: 3 },
      feature,
    })
  })

  it('routes trigger and analyticsParams to the PostHog leg only', () => {
    const { superwallArgs, trigger, analyticsParams } = splitTrackedArgs({
      placement: 'sos',
      trigger: 'sos_open',
      analyticsParams: { halt_state: 'tired' },
    })
    expect(trigger).toBe('sos_open')
    expect(analyticsParams).toEqual({ halt_state: 'tired' })
    // Neither label survives into what Superwall receives.
    expect('trigger' in superwallArgs).toBe(false)
    expect('analyticsParams' in superwallArgs).toBe(false)
    expect(superwallArgs.params).toBeUndefined()
  })

  it('tolerates a bare placement with no extras', () => {
    const { superwallArgs, trigger, analyticsParams } = splitTrackedArgs({
      placement: 'settings',
    })
    expect(superwallArgs).toEqual({ placement: 'settings' })
    expect(trigger).toBeUndefined()
    expect(analyticsParams).toBeUndefined()
  })
})
