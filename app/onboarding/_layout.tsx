/**
 * Onboarding stack. A user who already finished is sent straight to the app:
 * mounting a step again could rewrite their quit date.
 */
import { useColors } from '@/hooks/useColors'
import { useUserHydrated } from '@/hooks/useUserHydrated'
import { useUserStore } from '@/store/userStore'
import { Redirect, Stack } from 'expo-router'

export default function OnboardingLayout() {
  const colors = useColors()
  const hydrated = useUserHydrated()
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  if (hydrated && hasCompletedOnboarding) {
    return <Redirect href="/(main)" />
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'slide_from_right',
      }}
    />
  )
}
