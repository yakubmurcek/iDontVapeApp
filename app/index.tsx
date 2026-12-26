/**
 * Index - Entry point that redirects based on onboarding status
 */

import { useSyncExternalStore } from 'react'
import { Redirect } from 'expo-router'
import { View, ActivityIndicator, StyleSheet } from 'react-native'
import { useUserStore } from '@/store/userStore'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { allDataLoaded, onDataLoaded } from '@/utils/storageRecovery'

export default function Index() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  // Profile, logs and settings: with one missing, new entries could not be saved.
  const isHydrated = useSyncExternalStore(onDataLoaded, allDataLoaded)
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  // Show loading while hydrating; if a read fails, components/StorageGate.tsx covers this.
  if (!isHydrated) {
    return (
      <View style={styles.container}>
        <ActivityIndicator
          size="large"
          color={colors.accent}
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

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
  })
