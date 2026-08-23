/**
 * Settings - notifications, privacy/analytics consent, and data reset.
 *
 * Also the (previously missing) home for the notifications toggle: until now
 * `notificationsEnabled` had no UI, so the whole notification subsystem was
 * unreachable. Toggling it here drives the bootstrap in app/_layout.
 */
import { Card } from '@/components/ui/Card'
import { Colors } from '@/constants/Colors'
import { PRIVACY_POLICY_URL } from '@/constants/links'
import { useSettingsStore } from '@/store/settingsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { resetAppData } from '@/utils/appReset'
import { requestPermissions } from '@/utils/notifications'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Bell, Shield, Trash2, X } from 'lucide-react-native'
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

const REMINDER_PRESETS = ['08:00', '09:00', '12:00', '18:00', '20:00']
const SWITCH_TRACK = { true: Colors.neonCyan, false: 'rgba(255, 255, 255, 0.15)' }

export default function SettingsScreen() {
  const router = useRouter()
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled)
  const setNotificationsEnabled = useSettingsStore((s) => s.setNotificationsEnabled)
  const dailyReminderTime = useSettingsStore((s) => s.dailyReminderTime)
  const setDailyReminderTime = useSettingsStore((s) => s.setDailyReminderTime)
  const analyticsConsent = useSettingsStore((s) => s.analyticsConsent)
  const setAnalyticsConsent = useSettingsStore((s) => s.setAnalyticsConsent)

  const analyticsOn = analyticsConsent === 'granted'

  // Enabling asks the OS first: flipping the switch before a grant would leave
  // it green while nothing schedules, and PostHog would log an enable that
  // never happened.
  const toggleNotifications = async (value: boolean) => {
    if (!value) {
      setNotificationsEnabled(false)
      track(ANALYTICS_EVENTS.notificationsDisabled, { source: 'settings' })
      return
    }

    // The OS call can reject outright (native module hiccup), not just resolve
    // false. Swallowing that into granted=false keeps the switch from moving
    // without an explanation and avoids an unhandled rejection.
    let granted = false
    try {
      granted = await requestPermissions()
    } catch (err) {
      if (__DEV__) console.warn('[settings] permission request threw:', err)
    }
    if (!granted) {
      Alert.alert(
        'Notifications are off',
        'Allow notifications in system Settings to get reminders.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      )
      return
    }

    setNotificationsEnabled(true)
    track(ANALYTICS_EVENTS.notificationsEnabled, { source: 'settings' })
  }

  // The opt-out is honored immediately by the analytics gate. We deliberately
  // don't emit an event on opt-out — we respect the user's choice.
  const toggleAnalytics = (value: boolean) => {
    setAnalyticsConsent(value ? 'granted' : 'denied')
  }

  const openPrivacyPolicy = () => {
    WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL).catch(() => {})
  }

  const confirmReset = () => {
    Alert.alert(
      'Reset all data?',
      'This permanently clears your profile, logs, streak, and settings on this device. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetAppData()
            router.replace('/')
          },
        },
      ],
    )
  }

  const version = Constants.expoConfig?.version ?? '1.0.0'

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.closeButton}
          // 24pt icon + 8pt padding = a 40pt target; the slop brings it to 44pt.
          hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
          accessibilityRole="button"
          accessibilityLabel="Close settings"
        >
          <X
            size={24}
            color={Colors.white}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Notifications */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Bell
              size={16}
              color={Colors.neonCyan}
            />
            <Text style={styles.sectionTitle}>NOTIFICATIONS</Text>
          </View>
          <View style={styles.row}>
            <View style={styles.rowTextWrap}>
              <Text style={styles.rowLabel}>Daily reminders</Text>
              <Text style={styles.rowHint}>
                Milestone alerts, check-in nudges, and a heads-up before your high-risk window.
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={SWITCH_TRACK}
              thumbColor="#fff"
              accessibilityLabel="Daily reminders"
            />
          </View>
          {notificationsEnabled && (
            <View style={styles.presetWrap}>
              <Text style={styles.rowHint}>Reminder time</Text>
              <View style={styles.chipRow}>
                {REMINDER_PRESETS.map((t) => {
                  const active = dailyReminderTime === t
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setDailyReminderTime(t)}
                      style={[styles.chip, active && styles.chipActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{t}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </View>
          )}
        </Card>

        {/* Privacy */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Shield
              size={16}
              color={Colors.neonCyan}
            />
            <Text style={styles.sectionTitle}>PRIVACY</Text>
          </View>
          <View style={styles.row}>
            <View style={styles.rowTextWrap}>
              <Text style={styles.rowLabel}>Anonymous analytics & crash reports</Text>
              <Text style={styles.rowHint}>
                Helps us learn where the app helps or falls short, and catch crashes. Anonymous — no
                personal info or journal text ever leaves your device.
              </Text>
            </View>
            <Switch
              value={analyticsOn}
              onValueChange={toggleAnalytics}
              trackColor={SWITCH_TRACK}
              thumbColor="#fff"
              accessibilityLabel="Anonymous analytics and crash reports"
            />
          </View>
          <TouchableOpacity
            onPress={openPrivacyPolicy}
            style={styles.linkRow}
            accessibilityRole="link"
            accessibilityLabel="Open privacy policy"
          >
            <Text style={styles.linkText}>Privacy Policy →</Text>
          </TouchableOpacity>
          <Text style={styles.disclaimer}>
            This app provides general wellness information, not medical advice. Consult your doctor
            before making health decisions.
          </Text>
        </Card>

        {/* Data */}
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <Trash2
              size={16}
              color={Colors.criticalRed}
            />
            <Text style={styles.sectionTitle}>DATA</Text>
          </View>
          <TouchableOpacity
            onPress={confirmReset}
            style={styles.resetRow}
            accessibilityRole="button"
            accessibilityLabel="Reset all data"
          >
            <Text style={styles.resetText}>Reset all data</Text>
            <Text style={styles.rowHint}>Clears everything on this device and starts fresh.</Text>
          </TouchableOpacity>
        </Card>

        <Text style={styles.version}>I Don&apos;t Vape · v{version}</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    position: 'relative',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.white,
  },
  closeButton: {
    position: 'absolute',
    right: 12,
    top: 8,
    padding: 8,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.subtleText,
    letterSpacing: 1.4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowTextWrap: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.white,
  },
  rowHint: {
    fontSize: 12,
    lineHeight: 17,
    color: Colors.subtleText,
    marginTop: 3,
  },
  presetWrap: {
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  chipActive: {
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
    borderColor: 'rgba(0, 240, 255, 0.55)',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.subtleText,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: {
    color: Colors.neonCyan,
  },
  linkRow: {
    paddingTop: 4,
  },
  linkText: {
    fontSize: 14,
    color: Colors.neonCyan,
    fontWeight: '600',
  },
  disclaimer: {
    fontSize: 11,
    lineHeight: 16,
    color: Colors.subtleText,
    opacity: 0.5,
  },
  resetRow: {
    paddingVertical: 2,
  },
  resetText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.criticalRed,
  },
  version: {
    textAlign: 'center',
    fontSize: 11,
    color: Colors.subtleText,
    opacity: 0.6,
    marginTop: 8,
  },
})
