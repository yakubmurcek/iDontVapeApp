/**
 * Not Found - fallback for unmatched deep links
 *
 * Without this, an unknown idontvape:// path renders expo-router's default
 * Unmatched screen (black, developer-styled) with no way out. The placeholder
 * below is visible because <Redirect> is effect-based; without it the user
 * would stare at a blank frame before the bounce fires. Redirecting to /
 * reuses index.tsx's hydration-aware onboarding-vs-main decision rather than
 * duplicating it here.
 */

import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { Redirect } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

export default function NotFound() {
  const styles = useStyles(makeStyles)
  return (
    <>
      <View style={styles.container}>
        <Text style={styles.text}>Signal lost.</Text>
      </View>
      <Redirect href="/" />
    </>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: {
      fontSize: 16,
      color: colors.textMuted,
    },
  })
