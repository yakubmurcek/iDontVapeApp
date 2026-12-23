/**
 * Restore Purchases with user-facing outcomes. Used by the wall, the lock
 * overlay and Settings (Apple requires a restore path).
 */
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { useCallback, useState } from 'react'
import { Alert } from 'react-native'

export function useRestorePurchases(source: 'app' | 'paywall' = 'app') {
  const [restoring, setRestoring] = useState(false)

  const restore = useCallback(async () => {
    if (restoring) return
    setRestoring(true)
    try {
      // Asks Apple for this Apple ID's purchases, then re-reads StoreKit. An
      // ACTIVE result also unlocks the gate through the subscription store.
      const status = await useSubscriptionStore.getState().restore()
      if (status === 'ACTIVE') {
        track(ANALYTICS_EVENTS.purchaseRestored, { source })
        Alert.alert('Restored', 'Your subscription is active on this device.')
      } else if (status === 'INACTIVE') {
        Alert.alert('No purchases found', "There's nothing to restore on this Apple ID.")
      } else {
        Alert.alert(
          'Restore failed',
          "We couldn't verify your purchases. Check your connection and try again.",
        )
      }
    } finally {
      setRestoring(false)
    }
  }, [restoring, source])

  return { restore, restoring }
}
