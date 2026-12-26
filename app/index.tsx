/**
 * Index - Entry point that redirects based on onboarding status
 */

import { useSyncExternalStore } from 'react'
import { Redirect } from 'expo-router'
import { View, ActivityIndicator, StyleSheet } from 'react-native'
import { useUserStore } from '@/store/userStore'
import { Colors } from '@/constants/Colors'
import { allDataLoaded, onDataLoaded } from '@/utils/storageRecovery'

export default function Index() {
  // Profile, logs and settings: with one missing, new entries could not be saved.
  const isHydrated = useSyncExternalStore(onDataLoaded, allDataLoaded)
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  // Show loading while hydrating; if a read fails, components/StorageGate.tsx covers this.
  if (!isHydrated) {
    return (
      <View style={styles.container}>
        <ActivityIndicator
          size="large"
          color={Colors.accent}
        />
      </View>
    )
  }

  // Redirect based on onboarding status
  if (hasCompletedOnboarding) {
    return <Redirect href="/(main)" />
  }

  return <Redirect href="/onboarding" />
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
