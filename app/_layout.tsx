/**
 * Root Layout - App entry with providers
 */

import { AnalyticsConsentPrompt } from '@/components/AnalyticsConsentPrompt'
import { touchWatch } from '@/components/cloud/gaze'
import { StorageGate } from '@/components/StorageGate'
import { SubscriptionTracker } from '@/components/SubscriptionTracker'
import { Colors } from '@/constants/Colors'
import { useSettingsStore } from '@/store/settingsStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { initAnalytics } from '@/utils/analyticsBootstrap'
import { createSessionTracker } from '@/utils/appSession'
import { navigationIntegration } from '@/utils/crashReporting'
import { applyDevSeed, devSeedFromEnv } from '@/utils/devSeed'
import { syncFreeWindowAnchor } from '@/utils/freeWindowAnchor'
import { routeForNotification } from '@/utils/notificationRoutes'
import { syncNotifications } from '@/utils/notificationSync'
import {
  consumeColdStartNotificationResponse,
  markNotificationHandled,
  notificationDate,
} from '@/utils/notifications'
import { allDataLoaded, onDataLoaded } from '@/utils/storageRecovery'
import * as Notifications from 'expo-notifications'
import { Href, Stack, useRouter, usePathname, useNavigationContainerRef } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef } from 'react'
import { useDaylight } from '@/hooks/useDaylight'
import { Appearance, AppState, AppStateStatus, Platform, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import * as Sentry from '@sentry/react-native'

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

  // Resolve analytics consent + context first, then record the app-open once
  // consent has resolved (so the first event isn't dropped during the
  // pre-hydration window).
  useEffect(() => {
    return initAnalytics(() => {
      track(ANALYTICS_EVENTS.appOpened, { source: 'mount' })
    })
  }, [])

  // StoreKit: connect, read the entitlement, load the plans, and listen for
  // purchases from the first second (renewals and interrupted purchases are
  // replayed at launch). See store/subscriptionStore.ts.
  useEffect(() => useSubscriptionStore.getState().start(), [])

  // Foreground/background lifecycle → session length + return visits.
  useEffect(() => {
    const session = createSessionTracker(Date.now())
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      const change = session(state, Date.now())
      if (change?.type === 'opened') {
        track(ANALYTICS_EVENTS.appOpened, { source: 'foreground' })
      } else if (change?.type === 'backgrounded') {
        track(ANALYTICS_EVENTS.appBackgrounded, { session_seconds: change.seconds })
      }
      if (state === 'active') {
        // Catch a subscription that ran out (or was bought elsewhere) while
        // the app was in the background.
        void useSubscriptionStore.getState().refresh()
        // Rebuild the plan on every foreground, not just cold start: the
        // daily pushes are a rolling week from the last open, and the "we
        // miss you" pushes count from now (utils/notificationPlan.ts).
        if (allDataLoaded() && useSettingsStore.getState().notificationsEnabled) {
          void syncNotifications()
        }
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
    // Cold-start bootstrap waits for profile, logs and settings to load: before
    // that they hold defaults, and the plan would be empty or, without the
    // logs, count a run that a slip already ended.
    let bootstrapRan = false
    const runInitialBootstrap = () => {
      if (bootstrapRan) return
      if (!allDataLoaded()) return
      bootstrapRan = true
      const seed = devSeedFromEnv(__DEV__, process.env.EXPO_PUBLIC_DEV_SEED)
      if (seed) {
        // Local development only: a named state for simulator screenshots.
        applyDevSeed(seed)
        void syncNotifications()
      } else {
        // Before the user can finish onboarding: a reinstall gets its old free
        // window back from the Keychain (also backfills pre-remake users).
        // Pushes are planned after it: the anchor can move the free window's
        // end, and nothing may be scheduled past it. It never rejects.
        void syncFreeWindowAnchor().then(() => syncNotifications())
      }
    }
    runInitialBootstrap()
    const unsubDataLoaded = onDataLoaded(runInitialBootstrap)

    // User-driven settings changes only (the hydration transition looks like
    // a toggle to subscribers, hence the bootstrapRan guard).
    const unsubscribe = useSettingsStore.subscribe((state, prev) => {
      if (!bootstrapRan) return
      const changed =
        state.notificationsEnabled !== prev.notificationsEnabled ||
        state.dailyReminderTime !== prev.dailyReminderTime
      // Turning off goes through the same queue, so an in-flight run cannot
      // re-schedule after the cancel.
      if (changed) void syncNotifications()
    })

    // A purchase re-arms the full schedule; an expiry trims it to nothing
    // past the free window, so no push lands on the paywall.
    const unsubSubscription = useSubscriptionStore.subscribe((state, prev) => {
      if (!bootstrapRan) return
      if (state.status !== prev.status) {
        void syncNotifications()
      }
    })

    // A tapped notification. Routing to a modal is safe because the gate in
    // app/(main)/_layout.tsx bounces a locked user to the home screen and
    // replays the route after unlock.
    const routeFromNotificationResponse = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as
        | { type?: string; screen?: string; template?: string }
        | undefined
      const deliveredAt = notificationDate(response.notification.date)
      track(ANALYTICS_EVENTS.notificationOpened, {
        type: data?.type ?? 'unknown',
        screen: data?.screen ?? null,
        template: data?.template ?? null,
        fire_hour: deliveredAt?.getHours() ?? null,
        fire_weekday: deliveredAt?.getDay() ?? null,
      })
      const route = routeForNotification(data)
      // push() would stack a second Today, or the same sheet over itself.
      if (route === '/(main)') router.dismissTo(route as Href)
      else if (route) router.navigate(route as Href)
    }

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      void markNotificationHandled(response)
      routeFromNotificationResponse(response)
    })

    // The tap that cold-launched the app is not guaranteed to reach the
    // listener, so read it explicitly (de-duped against stale responses).
    void consumeColdStartNotificationResponse().then((response) => {
      if (response) routeFromNotificationResponse(response)
    })

    return () => {
      responseListener.current?.remove()
      unsubDataLoaded()
      unsubscribe()
      unsubSubscription()
    }
  }, [router])

  // Keyboards, alerts and pickers match the glass they come up over.
  const light = useDaylight()
  useEffect(() => {
    if (Platform.OS === 'ios') Appearance.setColorScheme(light === 'night' ? 'dark' : 'light')
  }, [light])

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.container}>
        <View
          style={styles.container}
          {...touchWatch}
        >
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.bg },
              animation: 'fade',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(main)" />
          </Stack>
          <AnalyticsConsentPrompt />
          <SubscriptionTracker />
          <StorageGate />
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
})

// Sentry.wrap needs no initialized client (it only composes error
// boundaries), so the SDK stays unconfigured here and Sentry.init runs from
// utils/analyticsBootstrap once consent resolves. See utils/crashReporting.
export default Sentry.wrap(RootLayout)
