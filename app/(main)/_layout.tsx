/**
 * Main Layout: the home screen plus its modal screens.
 *
 * Also the home of the hard entry gate. `usePaywallGate()` is mounted here
 * rather than in `index.tsx` so it runs for EVERY route in the group, and the
 * guard below bounces a locked user off any route that isn't the dashboard or
 * the privacy screen. The dashboard is the only screen that renders the lock
 * overlay; the privacy screen holds nothing a subscription pays for. Every
 * other route here is a modal that would otherwise be fully interactive behind
 * the wall.
 */

import { useColors } from '@/hooks/useColors'
import { usePaywallGate } from '@/hooks/usePaywallGate'
import { useDataReady } from '@/hooks/useDataReady'
import { useUserHydrated } from '@/hooks/useUserHydrated'
import { useUserStore } from '@/store/userStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { shouldRedirectToGate, shouldReplayRoute } from '@/utils/paywallGate'
import { Redirect, Stack, usePathname } from 'expo-router'
import { useEffect, useRef } from 'react'

export default function MainLayout() {
  const colors = useColors()
  const { isLocked } = usePaywallGate()
  const pathname = usePathname()
  const setPendingRoute = usePaywallGateStore((state) => state.setPendingRoute)
  const dataReady = useDataReady()
  const userHydrated = useUserHydrated()
  const hasCompletedOnboarding = useUserStore((state) => state.hasCompletedOnboarding)

  // Bounce each offending path at most once. `isGateHostPath` encodes what
  // usePathname() reports for `(main)/index` (groups are omitted from the URL,
  // so '/'); if a router upgrade ever changed that spelling, an unconditional
  // redirect would fight itself forever. Failing to a single wasted replace is
  // the right failure mode — the gate still holds either way.
  const lastBouncedRef = useRef<string | null>(null)

  // Decided during RENDER, not in an effect: expo-router's <Redirect> is itself
  // effect-based, so the only before-paint mechanism is conditional rendering.
  // When blocked we return the redirect instead of the Stack and the offending
  // screen never mounts, so its controls never draw for even one frame.
  const blocked = shouldRedirectToGate(pathname, isLocked)

  useEffect(() => {
    if (!blocked) {
      lastBouncedRef.current = null
      return
    }
    if (lastBouncedRef.current === pathname) return
    lastBouncedRef.current = pathname
    // Stash where they were headed so the gate can replay it after unlock —
    // a subscriber who cold-started from a notification tap still lands on the
    // right screen, they just pass through the entitlement check first.
    if (shouldReplayRoute(pathname)) setPendingRoute(pathname)
  }, [blocked, pathname, setPendingRoute])

  // No sheet above components/StorageGate.tsx: a tapped notification's route
  // stays in the URL and opens once the data has loaded.
  if (!dataReady) return null

  // Nobody without a profile belongs here: a data reset, or a deep link on a
  // fresh install. (`/` would resolve to this group's own index, so the
  // onboarding route is named explicitly.)
  if (userHydrated && !hasCompletedOnboarding) {
    return <Redirect href="/onboarding" />
  }

  if (blocked) {
    return <Redirect href="/(main)" />
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        presentation: 'modal',
      }}
    >
      <Stack.Screen
        name="index"
        options={{ presentation: 'card' }}
      />
      <Stack.Screen name="checkin" />
      <Stack.Screen name="sos" />
      <Stack.Screen name="slip" />
      <Stack.Screen name="progress" />
      <Stack.Screen name="logs" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="help" />
      <Stack.Screen name="privacy" />
      <Stack.Screen
        name="plans"
        options={{ presentation: 'fullScreenModal' }}
      />
      <Stack.Screen
        name="stage"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: 'fitToContents',
          sheetGrabberVisible: true,
          sheetCornerRadius: 28,
          contentStyle: { backgroundColor: colors.sheet },
        }}
      />
    </Stack>
  )
}
