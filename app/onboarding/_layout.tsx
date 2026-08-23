/**
 * Onboarding Layout - Stack navigator for onboarding flow
 */

import { ProgressDots } from '@/components/Onboarding/ProgressDots'
import { GlowText } from '@/components/ui/GlowText'
import { Colors } from '@/constants/Colors'
import { useUserStore } from '@/store/userStore'
import { Redirect, Stack, usePathname } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function OnboardingLayout() {
  const pathname = usePathname()
  const [isHydrated, setIsHydrated] = useState(false)
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  useEffect(() => {
    // Wait for store to hydrate from storage
    const unsubscribe = useUserStore.persist.onFinishHydration(() => {
      setIsHydrated(true)
    })

    // If already hydrated
    if (useUserStore.persist.hasHydrated()) {
      setIsHydrated(true)
    }

    return unsubscribe
  }, [])

  // A deep link straight into an onboarding route must never mount a step.
  // Calibration auto-fires onComplete after its animation, and completeOnboarding
  // unconditionally rewrites quitDate/lastVapeDate/milestones, so letting a
  // finished user sit here would silently reset their recovery clock.
  if (isHydrated && hasCompletedOnboarding) {
    return <Redirect href="/(main)" />
  }

  // Map routes to step indices. Total 6 — last 3 are personalization
  // (skippable but counted in the dots so progress reads honestly).
  const stepMap: Record<string, number> = {
    '/onboarding/duration': 0,
    '/onboarding/nicotine': 1,
    '/onboarding/puffs': 2,
    '/onboarding/triggers': 3,
    '/onboarding/motivation': 4,
    '/onboarding/risk-window': 5,
  }

  const currentStep = stepMap[pathname]
  const showHeader = currentStep !== undefined

  return (
    <View style={styles.container}>
      {showHeader && (
        <SafeAreaView style={styles.headerSafeArea}>
          <View style={styles.headerContent}>
            <View style={styles.headerText}>
              <GlowText size="sm">SYSTEM DIAGNOSTICS</GlowText>
              <Text style={styles.title}>Bio-Twin Calibration</Text>
            </View>
            <View style={styles.dotsContainer}>
              <ProgressDots
                totalSteps={6}
                currentStep={currentStep}
              />
            </View>
          </View>
        </SafeAreaView>
      )}

      <View style={styles.contentContainer}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="duration" />
          <Stack.Screen name="nicotine" />
          <Stack.Screen name="puffs" />
          <Stack.Screen name="triggers" />
          <Stack.Screen name="motivation" />
          <Stack.Screen name="risk-window" />
          <Stack.Screen
            name="calibration"
            options={{
              animation: 'fade',
              gestureEnabled: false,
            }}
          />
        </Stack>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
  },
  headerSafeArea: {
    backgroundColor: Colors.spaceCharcoal,
    zIndex: 10,
  },
  headerContent: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerText: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: Colors.white,
    marginTop: 8,
  },
  dotsContainer: {
    marginBottom: 10,
  },
  contentContainer: {
    flex: 1,
  },
})
