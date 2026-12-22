/**
 * The plans during the free days, opened from Settings: the same screen as the
 * hour-72 wall (one paywall, one set of prices), closable, with nothing locked.
 * After the free days this route is behind the gate like every other, so a
 * locked user gets the wall itself.
 */
import { Paywall } from '@/components/paywall/Paywall'
import { WALL_PLACEMENT } from '@/hooks/usePaywallGate'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { CELEBRATION_MS } from '@/utils/paywallGate'
import { PAYWALL_NAME } from '@/utils/purchases'
import { useRouter } from 'expo-router'
import React, { useCallback, useEffect, useRef } from 'react'

const TRIGGER = 'settings'

export default function Plans() {
  const router = useRouter()
  const subscribed = useSubscriptionStore((s) => s.status === 'ACTIVE')

  // The cross and the celebration timer can both ask; a second back() would
  // close Settings too.
  const closed = useRef(false)
  const close = useCallback(() => {
    if (closed.current) return
    closed.current = true
    if (router.canGoBack()) router.back()
    else router.replace('/(main)')
  }, [router])

  useEffect(() => {
    const props = { placement: WALL_PLACEMENT, trigger: TRIGGER, paywall_name: PAYWALL_NAME }
    track(ANALYTICS_EVENTS.paywallTriggered, props)
    track(ANALYTICS_EVENTS.paywallShown, props)
  }, [])

  // Bought or restored here: the same short celebration as the wall, then back.
  useEffect(() => {
    if (!subscribed) return
    const t = setTimeout(close, CELEBRATION_MS)
    return () => clearTimeout(t)
  }, [subscribed, close])

  return (
    <Paywall
      celebrating={subscribed}
      preview={{ trigger: TRIGGER, onClose: close }}
    />
  )
}
