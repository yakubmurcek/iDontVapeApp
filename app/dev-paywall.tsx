/**
 * Development only: the hour-72 wall with sample StoreKit plans, to judge the
 * look without a purchase setup (open with EXPO_PUBLIC_DEV_OPEN_ROUTE=/dev-paywall,
 * or /dev-paywall?state=error|loading|pending|failed). Release builds redirect home.
 *
 * ?state=bought plays the purchase moment 4 s in, the way GateOverlay does it:
 * the wall celebrates for CELEBRATION_MS, then fades out onto the sky.
 */
import { Paywall } from '@/components/paywall/Paywall'
import { NightSky } from '@/components/ui/NightSky'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { CELEBRATION_MS } from '@/utils/paywallGate'
import { PRODUCT_IDS, type Plan } from '@/utils/purchases'
import { Redirect, useLocalSearchParams } from 'expo-router'
import React, { useEffect, useState } from 'react'

const SAMPLE_PLANS: Plan[] = [
  { id: PRODUCT_IDS.yearly, period: 'year', displayPrice: '$49.99', price: 49.99, currency: 'USD' },
  { id: PRODUCT_IDS.monthly, period: 'month', displayPrice: '$7.99', price: 7.99, currency: 'USD' },
]

export default function DevPaywall() {
  const { state } = useLocalSearchParams<{ state?: string }>()
  const [phase, setPhase] = useState<'wall' | 'celebrating' | 'gone'>('wall')
  useEffect(() => {
    if (!__DEV__ || state !== 'bought') return
    const a = setTimeout(() => setPhase('celebrating'), 4000)
    const b = setTimeout(() => setPhase('gone'), 4000 + CELEBRATION_MS)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [state])
  // The sample plans are in place before the wall opens, as when the app has
  // loaded them at launch. The dev build has no StoreKit products, so the
  // launch load fails late: put them back if it lands after this.
  const [seeded, setSeeded] = useState(false)
  useEffect(() => {
    if (!__DEV__) return
    const want = {
      plansState: state === 'error' ? 'error' : state === 'loading' ? 'loading' : 'ready',
      flow: state === 'pending' ? 'pending' : state === 'failed' ? 'failed' : 'idle',
    } as const
    const seed = () => {
      const s = useSubscriptionStore.getState()
      if (s.plansState === want.plansState && s.plans.length > 0) return
      useSubscriptionStore.setState({ plans: SAMPLE_PLANS, ...want })
    }
    seed()
    setSeeded(true)
    return useSubscriptionStore.subscribe(seed)
  }, [state])
  if (!__DEV__) return <Redirect href="/" />
  if (!seeded) return <NightSky />
  return (
    <>
      <NightSky />
      {phase === 'gone' ? null : <Paywall celebrating={phase === 'celebrating'} />}
    </>
  )
}
