/**
 * "Write to Jakub": opens the user's own mail app with an empty message to the
 * support address. Nothing about their quit is filled in: only the app and iOS
 * version, where they can see it and delete it.
 */
import { SUPPORT_EMAIL } from '@/constants/links'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import Constants from 'expo-constants'
import { Alert, Linking, Platform } from 'react-native'

export function supportMailUrl(appVersion: string, osVersion: string): string {
  const subject = encodeURIComponent("I Don't Vape")
  const body = encodeURIComponent(`\n\n\nApp ${appVersion}, iOS ${osVersion}`)
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
}

export async function writeToJakub(source: 'settings' | 'slip'): Promise<void> {
  // Only that the button was tapped and where. Never what they write.
  track(ANALYTICS_EVENTS.supportEmailTapped, { source })
  try {
    await Linking.openURL(
      supportMailUrl(Constants.expoConfig?.version ?? '?', String(Platform.Version)),
    )
  } catch {
    // No mail app set up on this iPhone: show the address instead of nothing.
    Alert.alert("Mail isn't set up here", `You can write to me from anywhere:\n${SUPPORT_EMAIL}`)
  }
}
