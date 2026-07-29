/**
 * Main Layout - Tab/Stack structure for main app
 *
 * Also the home of the hard entry gate. `usePaywallGate()` is mounted here
 * rather than in `index.tsx` so it runs for EVERY route in the group, and the
 * guard below bounces a locked user off any route that isn't the dashboard.
 * The dashboard is the only screen that renders the lock overlay, so it is the
 * only place a locked user may sit; every other route here is a modal that
 * would otherwise be fully interactive behind the wall.
 */

import { Colors } from '@/constants/Colors'
import { usePaywallGate } from '@/hooks/usePaywallGate'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { shouldRedirectToGate } from '@/utils/paywallGate'
import { Stack, usePathname, useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'

export default function MainLayout() {
  const { isLocked } = usePaywallGate()
  const pathname = usePathname()
  const router = useRouter()
  const setPendingRoute = usePaywallGateStore((state) => state.setPendingRoute)

  // Bounce each offending path at most once. `isGateHostPath` encodes what
  // usePathname() reports for `(main)/index` (groups are omitted from the URL,
  // so '/'); if a router upgrade ever changed that spelling, an unconditional
  // redirect would fight itself forever. Failing to a single wasted replace is
  // the right failure mode — the gate still holds either way.
  const lastBouncedRef = useRef<string | null>(null)

  useEffect(() => {
    if (!shouldRedirectToGate(pathname, isLocked)) {
      lastBouncedRef.current = null
      return
    }
    if (lastBouncedRef.current === pathname) return
    lastBouncedRef.current = pathname
    // Stash where they were headed so the gate can replay it after unlock —
    // a subscriber who cold-started from a notification tap still lands on the
    // right screen, they just pass through the entitlement check first.
    setPendingRoute(pathname)
    router.replace('/(main)')
  }, [pathname, isLocked, router, setPendingRoute])

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.spaceCharcoal },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="sos"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="logs"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="scan"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="relapse"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="organ/[id]"
        options={{
          animation: 'none',
        }}
      />
    </Stack>
  )
}
