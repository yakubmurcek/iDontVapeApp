/**
 * The analytics switch, the legal links and "Reset all data". Shared by
 * Settings and the privacy screen a locked user can open (app/(main)/privacy.tsx),
 * so both always offer the same controls.
 */
import { Card } from '@/components/ui/Card'
import { LinkRow } from '@/components/ui/LinkRow'
import { PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/links'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { useSettingsStore } from '@/store/settingsStore'
import { resetAppData } from '@/utils/appReset'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import React from 'react'
import {
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

const open = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => {})

export function PrivacyCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const analyticsConsent = useSettingsStore((s) => s.analyticsConsent)
  const setAnalyticsConsent = useSettingsStore((s) => s.setAnalyticsConsent)
  return (
    <Card
      label="Privacy"
      style={style}
    >
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Text style={styles.rowTitle}>Anonymous analytics</Text>
          <Text style={styles.hint}>
            Which screens get used, when the app crashes, and that a slip, craving or check-in was
            logged. Never your notes or your why.
          </Text>
        </View>
        <Switch
          value={analyticsConsent === 'granted'}
          onValueChange={(v) => setAnalyticsConsent(v ? 'granted' : 'denied')}
          trackColor={{ true: colors.accent, false: colors.track }}
          thumbColor="#fff"
          accessibilityLabel="Anonymous analytics and crash reports"
        />
      </View>
      <LinkRow
        title="Privacy Policy"
        onPress={() => open(PRIVACY_POLICY_URL)}
      />
      <LinkRow
        title="Terms of Use"
        onPress={() => open(TERMS_OF_USE_URL)}
        last
      />
    </Card>
  )
}

export function ResetAllData() {
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const confirmReset = () => {
    Alert.alert(
      'Reset all data?',
      'This permanently clears your start date, check-ins, slips and settings on this device. It cannot be undone. Your subscription is not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await resetAppData()
            } catch {
              Alert.alert(
                "Couldn't delete everything",
                'Some of your data is still on this phone. Try again.',
              )
              return
            }
            router.replace('/onboarding')
          },
        },
      ],
    )
  }

  return (
    <Pressable
      onPress={confirmReset}
      style={styles.reset}
      accessibilityRole="button"
    >
      <Text style={styles.resetText}>Reset all data</Text>
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowTitle: { color: colors.text, fontSize: 16, fontWeight: '500' },
    hint: { color: colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 3 },
    reset: { alignSelf: 'flex-start', paddingVertical: 14, marginTop: 8 },
    resetText: { color: colors.danger, fontSize: 16, fontWeight: '500' },
  })
