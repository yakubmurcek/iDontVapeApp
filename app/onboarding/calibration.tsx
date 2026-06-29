/**
 * Calibration Step - Animated scan and damage calculation
 */

import { CalibrationAnim } from '@/components/Onboarding/CalibrationAnim'
import { PAYWALL_PLACEMENTS } from '@/constants/paywallPlacements'
import { useTrackedPlacement } from '@/hooks/useTrackedPlacement'
import { useLogsStore } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useUserStore } from '@/store/userStore'
import { calculateInitialDamage } from '@/utils/recoveryCalculator'
import { useRouter } from 'expo-router'
import React, { useCallback } from 'react'

export default function CalibrationStep() {
  const router = useRouter()
  const completeOnboarding = useUserStore((state) => state.completeOnboarding)
  const addLog = useLogsStore((state) => state.addLog)

  // Entry into the app is gated behind the onboarding paywall: this runs only
  // when Superwall lets the user through (already subscribed, just subscribed,
  // holdout, or no paywall configured). A non-subscriber stays on the Gated
  // paywall instead.
  const enterApp = useCallback(() => router.replace('/(main)'), [router])

  // Fail-open: if the SDK errors during registration the feature closure never
  // runs, so this fallback guarantees a user is never permanently trapped on
  // the calibration screen by a Superwall failure.
  const { registerPlacement } = useTrackedPlacement({ onError: enterApp })

  // Get collected data from store
  const {
    vapingDurationMonths,
    nicotineStrength,
    puffsPerDay,
    triggers,
    motivation,
    riskWindow,
    reset: resetOnboarding,
  } = useOnboardingStore()

  // Calculate damage for animation display
  const damageScore = calculateInitialDamage(vapingDurationMonths, nicotineStrength, puffsPerDay)

  const handleComplete = () => {
    // Save to store — forward all collected onboarding data including
    // the v2 personalization fields. Empty/null defaults are benign.
    completeOnboarding({
      vapingDurationMonths,
      nicotineStrength,
      puffsPerDay,
      triggers,
      motivation,
      riskWindow,
    })

    // Add initial log
    addLog('dailyCheckIn', { note: 'Recovery journey started' })

    // Clear temp data
    resetOnboarding()

    // Present the hard-gate paywall. Entry to the app happens only via the
    // gated `feature` closure (the user is entitled / subscribes) or the
    // onError fallback above — never unconditionally.
    void registerPlacement({
      placement: PAYWALL_PLACEMENTS.onboarding,
      trigger: 'onboarding_complete',
      feature: enterApp,
    })
  }

  return (
    <CalibrationAnim
      damageScore={damageScore}
      onComplete={handleComplete}
    />
  )
}
