import { expect, it } from 'vitest'

import { createSessionTracker } from '../utils/appSession'

it('counts an open only after the app really left the screen', () => {
  const session = createSessionTracker(0)
  // Control Center, or Apple's purchase sheet.
  expect(session('inactive', 5_000)).toBeNull()
  expect(session('active', 6_000)).toBeNull()
  // The whole session, not just the part after that.
  expect(session('background', 60_000)).toEqual({ type: 'backgrounded', seconds: 60 })
  expect(session('inactive', 99_000)).toBeNull()
  expect(session('active', 100_000)).toEqual({ type: 'opened' })
  expect(session('background', 110_000)).toEqual({ type: 'backgrounded', seconds: 10 })
})
