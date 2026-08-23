/**
 * Calibration Step - Animated scan and damage calculation
 */

import { CalibrationAnim } from '@/components/Onboarding/CalibrationAnim'
import { useLogsStore } from '@/store/logsStore'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { requestPermissions } from '@/utils/notifications'
import { calculateInitialDamage } from '@/utils/recoveryCalculator'
import { useRouter } from 'expo-router'
import React from 'react'

export default function CalibrationStep() {
  const router = useRouter()
  const completeOnboarding = useUserStore((state) => state.completeOnboarding)
  const addLog = useLogsStore((state) => state.addLog)
  const markJustCompletedOnboarding = useOnboardingHandoffStore(
    (state) => state.markJustCompletedOnboarding,
  )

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

  const handleComplete = async () => {
    // Ask for notification permission before onboarding is marked complete:
    // completeOnboarding schedules milestones + the risk-window nudge from the
    // fresh settings it reads, and notificationsEnabled defaults to false, so
    // skipping this ask meant new users never saw a prompt and nothing ever
    // scheduled. Standard ordering: ask first, paywall later.
    const granted = await requestPermissions()
    useSettingsStore.getState().setNotificationsEnabled(granted)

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

    // Locked-screen-then-wall: the hard-gate paywall no longer fires here.
    // Instead we flag this session as "just completed onboarding" and navigate
    // into the app unconditionally. The main screen renders in a locked state
    // and slides the `onboarding` paywall up over it ~1s later (see
    // app/(main)/index.tsx). The transient flag guarantees the wall fires once,
    // right after onboarding, and never on a later app reopen.
    markJustCompletedOnboarding()
    router.replace('/(main)')
  }

  return (
    <CalibrationAnim
      damageScore={damageScore}
      onComplete={handleComplete}
    />
  )
}
