/**
 * Risk-window step — single-select capture of the time-of-day bucket where
 * cravings most often hit. Schedules a daily nudge ~30 minutes before the
 * window opens (floored at 6am for the morning bucket).
 *
 * Optional. Skip / "no fixed time" → null risk window, no nudge scheduled.
 */

import { Button } from '@/components/ui/Button'
import { Colors } from '@/constants/Colors'
import { RISK_WINDOWS, RiskWindow, useOnboardingStore } from '@/store/onboardingStore'
import { useRouter } from 'expo-router'
import { ChevronLeft, Zap } from 'lucide-react-native'
import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

function describeWindow(window: RiskWindow): string {
  const fmt = (h: number) => {
    const period = h >= 12 ? 'pm' : 'am'
    const display = h % 12 === 0 ? 12 : h % 12
    return `${display}${period}`
  }
  return `${fmt(window.start)}–${fmt(window.end)}`
}

export default function RiskWindowStep() {
  const router = useRouter()
  const stored = useOnboardingStore((state) => state.riskWindow)
  const setRiskWindow = useOnboardingStore((state) => state.setRiskWindow)
  const [selected, setSelected] = useState<RiskWindow | null>(stored)

  const handleNext = () => {
    setRiskWindow(selected)
    router.push('/onboarding/calibration')
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.question}>When do cravings usually hit?</Text>
          <Text style={styles.subtitle}>
            We&apos;ll nudge you 30 minutes before so you can walk into it ready, not reactive.
          </Text>

          <View style={styles.optionList}>
            {RISK_WINDOWS.map((opt) => {
              const active = selected?.label === opt.label
              return (
                <TouchableOpacity
                  key={opt.label}
                  onPress={() => setSelected(opt)}
                  style={[styles.option, active && styles.optionActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <View style={styles.optionTextWrap}>
                    <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.optionRange}>{describeWindow(opt)}</Text>
                  </View>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active ? <View style={styles.radioDot} /> : null}
                  </View>
                </TouchableOpacity>
              )
            })}

            {/* Explicit "no fixed time" so users without a clear pattern aren't
                forced to pick. Functionally identical to skip but discoverable. */}
            <TouchableOpacity
              onPress={() => setSelected(null)}
              style={[styles.option, selected === null && styles.optionActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === null }}
            >
              <View style={styles.optionTextWrap}>
                <Text style={[styles.optionLabel, selected === null && styles.optionLabelActive]}>
                  No fixed time
                </Text>
                <Text style={styles.optionRange}>Cravings hit unpredictably</Text>
              </View>
              <View style={[styles.radio, selected === null && styles.radioActive]}>
                {selected === null ? <View style={styles.radioDot} /> : null}
              </View>
            </TouchableOpacity>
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
          <Button
            title="Begin Scan"
            onPress={handleNext}
            icon={
              <Zap
                size={20}
                color="#000"
              />
            }
          />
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
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  optionList: {
    gap: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.cardBackground,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  optionActive: {
    borderColor: 'rgba(0, 240, 255, 0.55)',
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
  },
  optionTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.white,
  },
  optionLabelActive: {
    color: Colors.neonCyan,
  },
  optionRange: {
    fontSize: 12,
    color: Colors.subtleText,
    marginTop: 2,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: Colors.neonCyan,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.neonCyan,
  },
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
})
