/**
 * Root Layout - App entry with providers
 */

import { AnalyticsConsentPrompt } from '@/components/AnalyticsConsentPrompt'
import { SubscriptionTracker } from '@/components/SubscriptionTracker'
import { SuperwallEventTracker } from '@/components/SuperwallEventTracker'
import { Colors } from '@/constants/Colors'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { initAnalytics } from '@/utils/analyticsBootstrap'
import { navigationIntegration } from '@/utils/crashReporting'
import { initializeNotificationBootstrap } from '@/utils/notificationBootstrap'
import {
  cancelAllNotifications,
  consumeColdStartNotificationResponse,
  markNotificationHandled,
  rescheduleInactivityTimers,
} from '@/utils/notifications'
import * as Notifications from 'expo-notifications'
import { Href, Stack, useRouter, usePathname, useNavigationContainerRef } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SuperwallProvider } from 'expo-superwall'
import { useEffect, useRef } from 'react'
import { AppState, AppStateStatus, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import * as Sentry from '@sentry/react-native'

const IOS_SUPERWALL_KEY = process.env.EXPO_PUBLIC_SUPERWALL_IOS_KEY ?? ''
const ANDROID_SUPERWALL_KEY = process.env.EXPO_PUBLIC_SUPERWALL_ANDROID_KEY ?? ''

if (!IOS_SUPERWALL_KEY && __DEV__) {
  console.warn('[superwall] EXPO_PUBLIC_SUPERWALL_IOS_KEY is not set — paywalls will not display')
}

function RootLayout() {
  const router = useRouter()
  const pathname = usePathname()
  const navigationRef = useNavigationContainerRef()

  // Hook Sentry's navigation tracing into expo-router so screen-navigation
  // timing spans are actually emitted (consent-gated via beforeSendTransaction).
  useEffect(() => {
    navigationIntegration.registerNavigationContainer(navigationRef)
  }, [navigationRef])
  const responseListener = useRef<Notifications.EventSubscription | null>(null)
  const sessionStartRef = useRef(Date.now())

  // Resolve analytics consent + context first, then record the app-open once
  // consent has resolved (so the first event isn't dropped during the
  // pre-hydration window).
  useEffect(() => {
    return initAnalytics(() => {
      track(ANALYTICS_EVENTS.appOpened, { source: 'mount' })
    })
  }, [])

  // Foreground/background lifecycle → session length + return visits.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        sessionStartRef.current = Date.now()
        track(ANALYTICS_EVENTS.appOpened, { source: 'foreground' })
        // Re-arm the TIME_INTERVAL inactivity/reactivation pushes on every
        // foreground, not just cold start — otherwise a user who backgrounds
        // (never kills) the app gets "we miss you" pushes while actively using it.
        if (useSettingsStore.getState().notificationsEnabled) {
          void rescheduleInactivityTimers()
        }
      } else if (state === 'background') {
        track(ANALYTICS_EVENTS.appBackgrounded, {
          session_seconds: Math.round((Date.now() - sessionStartRef.current) / 1000),
        })
      }
    })
    return () => sub.remove()
  }, [])

  // Explicit screen-view tracking (autocapture is off) — the backbone for
  // funnels and "last screen before drop-off".
  useEffect(() => {
    track(ANALYTICS_EVENTS.screenViewed, { screen: pathname })
  }, [pathname])

  useEffect(() => {
    // Use lastVapeDate (post-relapse recovery start) when present, otherwise the
    // original quitDate. Matches userStore.getRecoveryStartDate, so milestones
    // scheduled after a relapse correctly anchor to the new recovery clock.
    const readQuitDate = (): Date | null => {
      const { lastVapeDate, quitDate } = useUserStore.getState()
      const iso = lastVapeDate ?? quitDate
      return iso ? new Date(iso) : null
    }

    // Cold-start bootstrap must wait for AsyncStorage rehydration of *both*
    // stores. Reading them synchronously here returns the in-memory defaults
    // (notificationsEnabled=false, quitDate=null), so milestones/anniversaries
    // would silently never schedule until the user toggled notifications.
    let bootstrapRan = false
    const runInitialBootstrap = () => {
      if (bootstrapRan) return
      if (!useUserStore.persist.hasHydrated()) return
      if (!useSettingsStore.persist.hasHydrated()) return
      bootstrapRan = true

      const settings = useSettingsStore.getState()
      initializeNotificationBootstrap({
        notificationsEnabled: settings.notificationsEnabled,
        dailyReminderTime: settings.dailyReminderTime,
        quitDate: readQuitDate(),
        riskWindow: useUserStore.getState().riskWindow,
      }).catch(() => {})
    }

    // Warm path: both stores were already hydrated by the time this effect ran
    // (e.g. layout remount within the same JS lifetime).
    runInitialBootstrap()
    const unsubUserHydration = useUserStore.persist.onFinishHydration(runInitialBootstrap)
    const unsubSettingsHydration = useSettingsStore.persist.onFinishHydration(runInitialBootstrap)

    // User-driven settings changes only. Gated on `bootstrapRan` so the
    // hydration-driven default→persisted transition (which looks like a
    // user toggle to subscribe listeners) doesn't double-fire the bootstrap.
    const unsubscribe = useSettingsStore.subscribe((state, prev) => {
      if (!bootstrapRan) return
      const turnedOn = state.notificationsEnabled && !prev.notificationsEnabled
      const turnedOff = !state.notificationsEnabled && prev.notificationsEnabled
      const timeChanged =
        state.notificationsEnabled && state.dailyReminderTime !== prev.dailyReminderTime

      if (turnedOff) {
        cancelAllNotifications().catch(() => {})
      } else if (turnedOn || timeChanged) {
        initializeNotificationBootstrap({
          notificationsEnabled: state.notificationsEnabled,
          dailyReminderTime: state.dailyReminderTime,
          quitDate: readQuitDate(),
          riskWindow: useUserStore.getState().riskWindow,
        }).catch(() => {})
      }
    })

    // Shared routing for a tapped notification, used by both the live listener
    // and the cold-start launch path below.
    const routeFromNotificationResponse = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as
        | { type?: string; screen?: string }
        | undefined
      track(ANALYTICS_EVENTS.notificationOpened, {
        type: data?.type ?? 'unknown',
        screen: data?.screen ?? null,
      })
      // Routing straight to a modal screen is safe ONLY because the gate in
      // `app/(main)/_layout.tsx` guards the whole group: a locked user is
      // bounced to the dashboard and the intended route is replayed after they
      // unlock. Do not treat this as "notifications imply an entitled user" —
      // a lapsed subscriber keeps their already-scheduled notifications
      // (nothing cancels them on entitlement loss, deliberately: those pushes
      // are the re-conversion path back to the wall).
      // Key on the payload's `screen` hint first, falling back to type for
      // producers without one (milestone). The daily reminder carries
      // screen:'scan', so a type clause listing it here would be dead code:
      // its copy says "run your scan" and that is where its taps already land.
      if (data?.type === 'riskWindow' || data?.screen === 'sos') {
        router.push('/(main)/sos' as Href)
      } else if (data?.screen === 'scan') {
        router.push('/(main)/scan' as Href)
      } else if (data?.type === 'milestone' || data?.screen === 'index') {
        // Milestone, anniversary, and reactivation taps all point at the
        // dashboard rather than one specific screen.
        router.push('/(main)' as Href)
      }
    }

    // Handle notification taps while the app is running/backgrounded.
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      void markNotificationHandled(response)
      routeFromNotificationResponse(response)
    })

    // Cold-start tap: the listener above is not guaranteed to fire for the tap
    // that launched the app from a killed state, so read the launch response
    // explicitly. `consumeColdStartNotificationResponse` de-dupes so we never
    // re-route a stale response on an ordinary manual launch.
    void consumeColdStartNotificationResponse().then((response) => {
      if (response) routeFromNotificationResponse(response)
    })

    return () => {
      responseListener.current?.remove()
      unsubUserHydration()
      unsubSettingsHydration()
      unsubscribe()
    }
  }, [router])

  return (
    <SuperwallProvider apiKeys={{ ios: IOS_SUPERWALL_KEY, android: ANDROID_SUPERWALL_KEY }}>
      <SafeAreaProvider>
        <GestureHandlerRootView style={styles.container}>
          <View style={styles.container}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: Colors.spaceCharcoal },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(main)" />
            </Stack>
            <AnalyticsConsentPrompt />
            <SubscriptionTracker />
            <SuperwallEventTracker />
          </View>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </SuperwallProvider>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
  },
})

// Sentry.wrap needs no initialized client (it only composes error
// boundaries), so the SDK stays unconfigured here and Sentry.init runs from
// utils/analyticsBootstrap once consent resolves. See utils/crashReporting.
export default Sentry.wrap(RootLayout)
