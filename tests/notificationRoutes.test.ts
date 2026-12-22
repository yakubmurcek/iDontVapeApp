import { describe, expect, it } from 'vitest'
import { routeForNotification } from '../utils/notificationRoutes'

describe('routeForNotification', () => {
  it('routes the new pushes', () => {
    expect(routeForNotification({ type: 'checkInReminder', screen: 'checkin' })).toBe(
      '/(main)/checkin',
    )
    expect(routeForNotification({ type: 'riskWindow', screen: 'sos' })).toBe('/(main)/sos')
    expect(routeForNotification({ type: 'stage', screen: 'progress' })).toBe('/(main)/progress')
    expect(routeForNotification({ type: 'anniversary', screen: 'index' })).toBe('/(main)')
  })

  it('maps pushes the old app scheduled onto the new screens', () => {
    expect(routeForNotification({ type: 'dailyReminder', screen: 'scan' })).toBe('/(main)/checkin')
    expect(routeForNotification({ type: 'streakAtRisk', screen: 'scan' })).toBe('/(main)/checkin')
    expect(routeForNotification({ type: 'milestone' })).toBe('/(main)/progress')
    expect(routeForNotification({ type: 'riskWindow' })).toBe('/(main)/sos')
    expect(routeForNotification({ type: 'riskWindow', screen: 'progress' })).toBe(
      '/(main)/progress',
    )
    expect(routeForNotification({ type: 'riskWindow', screen: 'index' })).toBe('/(main)')
  })

  it('ignores unknown payloads', () => {
    expect(routeForNotification(undefined)).toBeNull()
    expect(routeForNotification({ type: 42, screen: {} })).toBeNull()
  })
})
