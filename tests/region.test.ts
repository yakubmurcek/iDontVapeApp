import { describe, expect, it, vi } from 'vitest'

import { consentRequiredForRegion } from '../utils/region'

// region.ts imports expo-localization at module load (native module). Mock it
// so the pure consentRequiredForRegion() can be tested under node.
vi.mock('expo-localization', () => ({ getLocales: () => [] }))

describe('consentRequiredForRegion', () => {
  it('requires consent across the EEA / UK (case-insensitive)', () => {
    for (const code of ['DE', 'FR', 'IE', 'ES', 'IT', 'NL', 'gb', 'no', 'is', 'LI']) {
      expect(consentRequiredForRegion(code)).toBe(true)
    }
  })

  it('does not require consent outside the EEA / UK', () => {
    for (const code of ['US', 'CA', 'AU', 'JP', 'BR', 'IN', 'CH']) {
      expect(consentRequiredForRegion(code)).toBe(false)
    }
  })

  it('fails safe (consent required) when the region is unknown', () => {
    expect(consentRequiredForRegion(null)).toBe(true)
    expect(consentRequiredForRegion(undefined)).toBe(true)
    expect(consentRequiredForRegion('')).toBe(true)
  })
})
