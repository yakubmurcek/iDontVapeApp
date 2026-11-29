/**
 * Restore Purchases with user-facing outcomes. Used by the lock overlay and
 * by Settings (Apple requires a restore path).
 */
import { useGateRecoveryActions } from '@/hooks/usePaywallGate'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { entitlementsToStatus } from '@/utils/paywallGate'
import { useUser } from 'expo-superwall'
import { useCallback, useState } from 'react'
import { Alert } from 'react-native'

export function useRestorePurchases() {
  const { restore: gateRestore } = useGateRecoveryActions()
  const { getEntitlements, setSubscriptionStatus } = useUser()
  const [restoring, setRestoring] = useState(false)

  const restore = useCallback(async () => {
    if (restoring) return
    setRestoring(true)
    try {
      const result = await gateRestore()
      if (!result) {
        Alert.alert(
          'Restore failed',
          "We couldn't verify your purchases. Check your connection and try again.",
        )
        return
      }
      // `restored` only means StoreKit finished its round trip; the status
      // event may not have landed yet, so re-read entitlements directly.
      const status = entitlementsToStatus(await getEntitlements())
      if (status.status === 'ACTIVE') {
        await setSubscriptionStatus(status)
        track(ANALYTICS_EVENTS.purchaseRestored, { source: 'app' })
        Alert.alert('Restored', 'Your subscription is active on this device.')
      } else {
        Alert.alert('No purchases found', "There's nothing to restore on this Apple ID.")
      }
    } catch (err) {
      if (__DEV__) console.warn('[restore] threw:', err)
      Alert.alert(
        'Restore failed',
        "We couldn't verify your purchases. Check your connection and try again.",
      )
    } finally {
      setRestoring(false)
    }
  }, [restoring, gateRestore, getEntitlements, setSubscriptionStatus])

  return { restore, restoring }
}
