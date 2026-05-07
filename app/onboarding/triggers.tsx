/**
 * Triggers step — multi-select capture of what historically pulls the user
 * back to the vape. Powers the SOS screen's pre-selected trigger and seeds
 * the insights engine before any cravings have been logged.
 *
 * Optional. Skip → empty triggers list, no downstream behavior change.
 */

import { Button } from '@/components/ui/Button'
import { Colors } from '@/constants/Colors'
import { CravingTrigger, CRAVING_TRIGGERS } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { Href, useRouter } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function TriggersStep() {
  const router = useRouter()
  const stored = useOnboardingStore((state) => state.triggers)
  const setTriggers = useOnboardingStore((state) => state.setTriggers)
  const [selected, setSelected] = useState<CravingTrigger[]>(stored)

  const toggle = (id: CravingTrigger) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]))
  }

  const handleNext = () => {
    setTriggers(selected)
    router.push('/onboarding/motivation' as Href)
  }

  const handleSkip = () => {
    // Persist whatever's currently selected (could be empty) so a "Skip" after
    // tapping a few chips doesn't silently drop them.
    setTriggers(selected)
    router.push('/onboarding/motivation' as Href)
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.question}>What pulls you back?</Text>
          <Text style={styles.subtitle}>
            Tap any that apply. We&apos;ll watch for these in your patterns.
          </Text>

          <View style={styles.chipRow}>
            {CRAVING_TRIGGERS.map((opt) => {
              const active = selected.includes(opt.id)
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => toggle(opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </ScrollView>

        <View style={styles.navigation}>
          <Button
            title="Back"
            onPress={() => router.back()}
            variant="ghost"
            icon={
              <ChevronLeft
                size={20}
                color="rgba(255,255,255,0.7)"
              />
            }
          />
          <View style={styles.rightActions}>
            <TouchableOpacity
              onPress={handleSkip}
              style={styles.skipButton}
              accessibilityRole="button"
            >
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
            <Button
              title="Next"
              onPress={handleNext}
              icon={
                <ChevronRight
                  size={20}
                  color="#000"
                />
              }
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
  },
  question: {
    fontSize: 22,
    fontWeight: '600',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.subtleText,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
    paddingHorizontal: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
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
    fontSize: 14,
    color: Colors.subtleText,
    fontWeight: '500',
  },
  chipTextActive: {
    color: Colors.neonCyan,
    fontWeight: '600',
  },
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  skipButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  skipText: {
    fontSize: 13,
    color: Colors.subtleText,
    fontWeight: '500',
  },
})
