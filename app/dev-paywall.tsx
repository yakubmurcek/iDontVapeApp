/**
 * Development only: the hour-72 wall with sample StoreKit plans, to judge the
 * look without a purchase setup (open with EXPO_PUBLIC_DEV_OPEN_ROUTE=/dev-paywall,
 * or /dev-paywall?state=error|loading|pending|failed). Release builds redirect home.
 */
import { Paywall } from '@/components/paywall/Paywall'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { PRODUCT_IDS } from '@/utils/purchases'
import { Redirect, useLocalSearchParams } from 'expo-router'
import React, { useEffect } from 'react'

export default function DevPaywall() {
  const { state } = useLocalSearchParams<{ state?: string }>()
  useEffect(() => {
    if (!__DEV__) return
    // After the wall's own first load, which fails without StoreKit.
    const t = setTimeout(
      () =>
        useSubscriptionStore.setState({
          plans: [
            {
              id: PRODUCT_IDS.yearly,
              period: 'year',
              displayPrice: '$49.99',
              price: 49.99,
              currency: 'USD',
            },
            {
              id: PRODUCT_IDS.monthly,
              period: 'month',
              displayPrice: '$7.99',
              price: 7.99,
              currency: 'USD',
            },
          ],
          plansState: state === 'error' ? 'error' : state === 'loading' ? 'loading' : 'ready',
          flow: state === 'pending' ? 'pending' : state === 'failed' ? 'failed' : 'idle',
        }),
      600,
    )
    return () => clearTimeout(t)
  }, [state])
  if (!__DEV__) return <Redirect href="/" />
  return <Paywall />
}
