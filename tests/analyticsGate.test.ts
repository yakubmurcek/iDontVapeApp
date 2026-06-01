import { describe, expect, it, vi } from 'vitest'

import { analyticsAllowed } from '../utils/analytics'

// analytics.ts imports posthog-react-native at module load. Mock it so the
// pure analyticsAllowed() gate can be tested under node.
vi.mock('posthog-react-native', () => ({ default: class {} }))

describe('analyticsAllowed', () => {
  it('requires BOTH a configured key and granted consent', () => {
    expect(analyticsAllowed('phc_key', true)).toBe(true)
    expect(analyticsAllowed('phc_key', false)).toBe(false)
    expect(analyticsAllowed('', true)).toBe(false)
    expect(analyticsAllowed('', false)).toBe(false)
  })
})
