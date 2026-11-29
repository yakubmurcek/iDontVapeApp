/**
 * Onboarding stack. A user who already finished is sent straight to the app:
 * mounting a step again could rewrite their quit date.
 */
import { Colors } from '@/constants/Colors'
import { useUserHydrated } from '@/hooks/useUserHydrated'
import { useUserStore } from '@/store/userStore'
import { Redirect, Stack } from 'expo-router'

export default function OnboardingLayout() {
  const hydrated = useUserHydrated()
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  if (hydrated && hasCompletedOnboarding) {
    return <Redirect href="/(main)" />
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.bg },
        animation: 'slide_from_right',
      }}
    />
  )
}
