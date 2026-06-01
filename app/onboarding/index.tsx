/**
 * Onboarding Index - Redirects to first step
 */

import { Colors } from '@/constants/Colors'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'

export default function OnboardingIndex() {
  const router = useRouter()

  useEffect(() => {
    // Funnel anchor: the single entry point into onboarding. Pairs with
    // onboarding_completed (userStore) to give a clean start→finish conversion
    // rate; per-step drop-off comes from auto screen_viewed on each route.
    track(ANALYTICS_EVENTS.onboardingStarted)
    router.replace('/onboarding/welcome')
  }, [router])

  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={Colors.neonCyan}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
