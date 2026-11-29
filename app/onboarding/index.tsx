import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { Redirect } from 'expo-router'
import { useEffect } from 'react'

/** Funnel anchor: the one entry point into onboarding. */
export default function OnboardingIndex() {
  useEffect(() => {
    track(ANALYTICS_EVENTS.onboardingStarted)
  }, [])
  return <Redirect href="/onboarding/welcome" />
}
