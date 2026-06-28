import { describe, expect, it, vi } from 'vitest'

import { emitInstallOnce } from '../utils/installEvent'

describe('emitInstallOnce', () => {
  it('fires and marks tracked on first call', () => {
    const fire = vi.fn()
    const markTracked = vi.fn()
    emitInstallOnce({ alreadyTracked: false, fire, markTracked })
    expect(fire).toHaveBeenCalledTimes(1)
    expect(markTracked).toHaveBeenCalledTimes(1)
  })

  it('does nothing once already tracked (idempotent across launches)', () => {
    const fire = vi.fn()
    const markTracked = vi.fn()
    emitInstallOnce({ alreadyTracked: true, fire, markTracked })
    expect(fire).not.toHaveBeenCalled()
    expect(markTracked).not.toHaveBeenCalled()
  })
})
