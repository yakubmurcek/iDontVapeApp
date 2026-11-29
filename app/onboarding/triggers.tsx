import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { CRAVING_TRIGGERS, type CravingTrigger } from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { useRouter } from 'expo-router'
import React from 'react'
import { StyleSheet, View } from 'react-native'

export default function Triggers() {
  const router = useRouter()
  const triggers = useOnboardingStore((s) => s.triggers)
  const setTriggers = useOnboardingStore((s) => s.setTriggers)
  const next = () => router.push('/onboarding/when')

  const toggle = (id: CravingTrigger) =>
    setTriggers(triggers.includes(id) ? triggers.filter((t) => t !== id) : [...triggers, id])

  return (
    <StepScreen
      step="triggers"
      title="What pulls you back to it?"
      subtitle="Pick any. The app will point these out when they show up in your cravings."
      onContinue={next}
      onSkip={() => {
        setTriggers([])
        next()
      }}
      continueDisabled={triggers.length === 0}
    >
      <View style={styles.row}>
        {CRAVING_TRIGGERS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            selected={triggers.includes(opt.id)}
            onPress={() => toggle(opt.id)}
          />
        ))}
      </View>
    </StepScreen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
})
