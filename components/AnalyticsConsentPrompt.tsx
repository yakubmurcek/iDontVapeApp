/**
 * First-run analytics consent prompt.
 *
 * Shown ONLY to users in a consent-required region (EEA / UK) who haven't yet
 * answered (analyticsConsent === 'unset'), and only after persisted settings
 * have hydrated. Everywhere else analytics defaults to on (opt-out) and this
 * never renders. Mounted once in the root layout.
 */
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { PRIVACY_POLICY_URL } from '@/constants/links'
import { useSettingsStore } from '@/store/settingsStore'
import { shouldPromptForConsent } from '@/utils/consent'
import { isConsentRequiredRegion } from '@/utils/region'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

export function AnalyticsConsentPrompt() {
  const styles = useStyles(makeStyles)
  const analyticsConsent = useSettingsStore((s) => s.analyticsConsent)
  const setAnalyticsConsent = useSettingsStore((s) => s.setAnalyticsConsent)
  // Region is stable for the session — compute once.
  const [consentRequired] = useState(() => isConsentRequiredRegion())
  // Wait for hydration before showing: pre-hydration 'unset' is not a real
  // answer, and a tap made now would be clobbered when the persisted value
  // merges in. Same pattern as utils/analyticsBootstrap.
  const [hydrated, setHydrated] = useState(() => useSettingsStore.persist.hasHydrated())
  useEffect(() => {
    const unsub = useSettingsStore.persist.onFinishHydration(() => setHydrated(true))
    return () => unsub?.()
  }, [])

  const visible = hydrated && shouldPromptForConsent(analyticsConsent, consentRequired)

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => setAnalyticsConsent('denied')}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Help improve the app?</Text>
          <Text style={styles.body}>
            We use anonymous analytics and crash reports to learn where the app helps people stop
            vaping, where it falls short, and what breaks. It&apos;s fully anonymous: no name, no
            email, no location. Your check-ins, notes and your why never leave your device. You can
            change this anytime in Settings.
          </Text>
          <TouchableOpacity
            onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel="Read the privacy policy"
          >
            <Text style={styles.link}>Read the privacy policy</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.primary}
            onPress={() => setAnalyticsConsent('granted')}
            accessibilityRole="button"
            accessibilityLabel="Allow anonymous analytics"
          >
            <Text style={styles.primaryText}>Allow anonymous analytics</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondary}
            onPress={() => setAnalyticsConsent('denied')}
            accessibilityRole="button"
            accessibilityLabel="No thanks"
          >
            <Text style={styles.secondaryText}>No thanks</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(5, 8, 28, 0.7)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 28,
    },
    card: {
      width: '100%',
      backgroundColor: colors.sheet,
      borderRadius: 28,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 12,
    },
    body: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
      marginBottom: 12,
    },
    link: {
      fontSize: 13,
      color: colors.accent,
      fontWeight: '600',
      textDecorationLine: 'underline',
      marginBottom: 20,
    },
    primary: {
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      marginBottom: 10,
    },
    primaryText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.onLilac,
      letterSpacing: 0.3,
    },
    secondary: {
      paddingVertical: 12,
      alignItems: 'center',
    },
    secondaryText: {
      fontSize: 14,
      color: colors.textMuted,
      fontWeight: '500',
    },
  })
