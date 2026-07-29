import { describe, expect, it, vi } from 'vitest'

import { crashReportingAllowed } from '../utils/crashReporting'

// crashReporting.ts imports @sentry/react-native and `expo` at module load.
// Mock them so the pure crashReportingAllowed() gate can be tested under node.
vi.mock('@sentry/react-native', () => ({
  init: vi.fn(),
  wrap: (c: unknown) => c,
  getCurrentScope: () => ({ clear: vi.fn() }),
  // crashReporting.ts builds `navigationIntegration` at module scope, so this
  // must be mocked too or the import throws before any assertion runs.
  reactNavigationIntegration: vi.fn(() => ({ registerNavigationContainer: vi.fn() })),
}))
vi.mock('expo', () => ({ isRunningInExpoGo: () => false }))

describe('crashReportingAllowed', () => {
  it('requires BOTH a configured DSN and granted consent', () => {
    expect(crashReportingAllowed('https://dsn', true)).toBe(true)
    expect(crashReportingAllowed('https://dsn', false)).toBe(false)
    expect(crashReportingAllowed('', true)).toBe(false)
    expect(crashReportingAllowed('', false)).toBe(false)
  })
})
