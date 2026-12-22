/**
 * Where a tapped notification goes. Pure so it can be tested without
 * expo-notifications.
 *
 * Old builds scheduled pushes with `screen: 'scan'` (daily scan, streak at
 * risk, inactivity) and `type: 'milestone'` with no screen. Those can still be
 * delivered once after the update, before the legacy schedule is cleared, so
 * they are mapped onto the new screens.
 */
export type NotificationRoute = '/(main)' | '/(main)/checkin' | '/(main)/sos' | '/(main)/progress'

export function routeForNotification(
  data: { type?: unknown; screen?: unknown } | null | undefined,
): NotificationRoute | null {
  const screen = typeof data?.screen === 'string' ? data.screen : undefined
  const type = typeof data?.type === 'string' ? data.type : undefined

  // A day-theme heads-up names its own screen; a bare riskWindow means SOS.
  if (screen === 'sos' || (type === 'riskWindow' && screen === undefined)) return '/(main)/sos'
  if (screen === 'checkin' || screen === 'scan') return '/(main)/checkin'
  if (screen === 'progress' || type === 'stage' || type === 'milestone') return '/(main)/progress'
  if (screen === 'index' || type === 'anniversary' || type === 'reactivation') return '/(main)'
  return null
}
