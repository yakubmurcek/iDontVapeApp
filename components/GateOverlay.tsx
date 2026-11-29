/**
 * Blur over the home screen while the paywall gate is locked. Blocks touches;
 * the content underneath is hidden from screen readers by the caller.
 * After the recovery timeout it offers Try again and Restore Purchases, so a
 * subscriber who is offline on a fresh install is never stuck.
 */
import { Button } from '@/components/ui/Button'
import { Colors } from '@/constants/Colors'
import { useGateRecoveryActions } from '@/hooks/usePaywallGate'
import { useRestorePurchases } from '@/hooks/useRestorePurchases'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { BlurView } from 'expo-blur'
import React from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'

export function GateOverlay() {
  const isLocked = usePaywallGateStore((s) => s.isLocked)
  const gateTimedOut = usePaywallGateStore((s) => s.gateTimedOut)
  const { retry } = useGateRecoveryActions()
  const { restore, restoring } = useRestorePurchases()

  if (!isLocked) return null

  return (
    <BlurView
      intensity={50}
      tint="dark"
      experimentalBlurMethod="dimezisBlurView"
      style={styles.overlay}
    >
      {gateTimedOut ? (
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
        </View>
      ) : (
        <ActivityIndicator
          size="small"
          color={Colors.accent}
        />
      )}
    </BlurView>
  )
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 18, 20, 0.35)',
  },
  box: { width: '82%', gap: 12 },
  text: { color: Colors.text, fontSize: 16, lineHeight: 23, textAlign: 'center', marginBottom: 8 },
})
