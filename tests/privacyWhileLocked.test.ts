import { describe, expect, it } from 'vitest'

import { isOpenWhileLocked, shouldRedirectToGate } from '../utils/paywallGate'

describe('a locked user and the privacy screen', () => {
  it('can open it, to opt out or delete their data without a plan', () => {
    expect(shouldRedirectToGate('/privacy', true)).toBe(false)
    expect(shouldRedirectToGate('/(main)/privacy', true)).toBe(false)
  })

  it('opens nothing else', () => {
    for (const path of [
      '/settings',
      '/sos',
      '/checkin',
      '/progress',
      '/logs',
      '/privacy/x',
      '/privacyx',
    ]) {
      expect(isOpenWhileLocked(path)).toBe(false)
      expect(shouldRedirectToGate(path, true)).toBe(true)
    }
  })
})
