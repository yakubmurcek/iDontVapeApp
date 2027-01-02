/**
 * What covers the home screen while the paywall gate is locked. Blocks
 * touches; the content underneath is hidden from screen readers by the caller.
 *
 * - The wall itself (components/paywall/Paywall.tsx) once the gate shows it,
 *   and for a short celebration after a purchase (or restore) unlocks the
 *   app from it, so the moment someone pays is never a hard cut.
 * - After "Not now": the locked Today, blurred, with "See plans", which brings
 *   the same wall back.
 * - After the recovery timeout (the subscription status never resolved): Try
 *   again and Restore Purchases, so a subscriber is never stuck.
 * - Both of those also link to the privacy screen (opt out, delete data).
 * - Otherwise a spinner while StoreKit answers.
 */
import { Paywall } from '@/components/paywall/Paywall'
import { Button } from '@/components/ui/Button'
import { Colors } from '@/constants/Colors'
import { useGateRecoveryActions } from '@/hooks/usePaywallGate'
import { useRestorePurchases } from '@/hooks/useRestorePurchases'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { BlurView } from 'expo-blur'
import { useRouter } from 'expo-router'
import { CELEBRATION_MS, unlockedFromWall } from '@/utils/paywallGate'
import React, { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

export function GateOverlay() {
  const isLocked = usePaywallGateStore((s) => s.isLocked)
  const gateTimedOut = usePaywallGateStore((s) => s.gateTimedOut)
  const paywallPresented = usePaywallGateStore((s) => s.paywallPresented)
  const paywallDeclined = usePaywallGateStore((s) => s.paywallDeclined)
  const seePlans = usePaywallGateStore((s) => s.seePlans)
  const { retry } = useGateRecoveryActions()
  const { restore, restoring } = useRestorePurchases()

  // Set during render (React's "state from the previous render" pattern), not
  // in an effect: an effect would first commit a frame without the wall, and
  // the celebration would mount a fresh wall that plays its entrance again.
  const showingWall = isLocked && paywallPresented
  const [wasShowingWall, setWasShowingWall] = useState(showingWall)
  const [celebrating, setCelebrating] = useState(false)
  if (showingWall !== wasShowingWall) {
    setWasShowingWall(showingWall)
    if (unlockedFromWall(wasShowingWall, isLocked)) setCelebrating(true)
  }
  // Always ends, so a paying user is never held behind the wall.
  useEffect(() => {
    if (!celebrating) return
    const t = setTimeout(() => setCelebrating(false), CELEBRATION_MS)
    return () => clearTimeout(t)
  }, [celebrating])

  if (celebrating && !isLocked) return <Paywall celebrating />
  if (!isLocked) return null
  if (paywallPresented) return <Paywall />

  let content: React.ReactNode
  if (gateTimedOut) {
    content = (
      <View style={styles.box}>
        <Text style={styles.text}>
          We couldn&apos;t check your subscription. Check your connection and try again.
        </Text>
        <Button
          title="Try again"
          onPress={retry}
        />
        <Button
          title="Restore Purchases"
          variant="secondary"
          onPress={() => void restore()}
          loading={restoring}
        />
        <PrivacyLink />
      </View>
    )
  } else if (paywallDeclined) {
    content = (
      <View style={styles.box}>
        <Text style={styles.text}>Your days stay saved on your phone.</Text>
        <Button
          title="See plans"
          onPress={seePlans}
        />
        <PrivacyLink />
      </View>
    )
  } else {
    content = (
      <ActivityIndicator
        size="small"
        color={Colors.accent}
      />
    )
  }

  return (
    <BlurView
      intensity={50}
      tint="dark"
      experimentalBlurMethod="dimezisBlurView"
      style={styles.overlay}
    >
      {content}
    </BlurView>
  )
}

/** Opting out and deleting your data never need a plan (App Review 5.1.1(ii)). */
function PrivacyLink() {
  const router = useRouter()
  return (
    <Text
      style={styles.link}
      onPress={() => router.navigate('/(main)/privacy')}
      accessibilityRole="link"
      suppressHighlighting
    >
      Privacy and data
    </Text>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13, 29, 73, 0.6)',
  },
  box: { width: '82%', gap: 12 },
  text: { color: Colors.text, fontSize: 16, lineHeight: 23, textAlign: 'center', marginBottom: 8 },
  // A line of 18 plus the padding: a 44 pt touch target.
  link: { color: Colors.text, fontSize: 14, lineHeight: 18, textAlign: 'center', padding: 13 },
})
