import { beforeEach, describe, expect, it, vi } from 'vitest'

const openURL = vi.fn()
const alert = vi.fn()
const track = vi.fn()
vi.mock('react-native', () => ({
  Alert: { alert },
  Linking: { openURL },
  Platform: { Version: '26.1' },
}))
vi.mock('expo-constants', () => ({ default: { expoConfig: { version: '1.0.0' } } }))
vi.mock('@/utils/analytics', () => ({
  ANALYTICS_EVENTS: { supportEmailTapped: 'support_email_tapped' },
  track,
}))

const { supportMailUrl, writeToJakub } = await import('../utils/support')
const { SUPPORT_EMAIL } = await import('../constants/links')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('writeToJakub', () => {
  it('fills in only the versions, nothing about the quit', () => {
    const url = new URL(supportMailUrl('1.0.0', '26.1'))
    expect(url.pathname).toBe(SUPPORT_EMAIL)
    expect(url.searchParams.get('subject')).toBe("I Don't Vape")
    expect(url.searchParams.get('body')?.trim()).toBe('App 1.0.0, iOS 26.1')
  })

  it('opens mail and tracks only where it was tapped', async () => {
    openURL.mockResolvedValue(true)
    await writeToJakub('slip')
    expect(openURL).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith('support_email_tapped', { source: 'slip' })
    expect(alert).not.toHaveBeenCalled()
  })

  it('shows the address when no mail app can open', async () => {
    openURL.mockRejectedValue(new Error('no handler'))
    await writeToJakub('settings')
    expect(alert.mock.calls[0][1]).toContain(SUPPORT_EMAIL)
  })
})
