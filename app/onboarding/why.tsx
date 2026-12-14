import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { Colors, Radius } from '@/constants/Colors'
import { ONBOARDING_MOTIVATION_MAX_LENGTH, useOnboardingStore } from '@/store/onboardingStore'
import { useRouter } from 'expo-router'
import React, { useEffect, useRef } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

const STARTERS = [
  'Breathe easier',
  'Save money',
  'Stop feeling hooked',
  'My health',
  'For my family',
]

export default function Why() {
  const router = useRouter()
  const motivation = useOnboardingStore((s) => s.motivation)
  const setMotivation = useOnboardingStore((s) => s.setMotivation)
  const next = () => router.push('/onboarding/triggers')
  const cloud = useRef<CloudBuddyHandle>(null)
  // A soft nod when a reason appears (typed or picked), not on every letter.
  const hasReason = motivation.trim().length > 0
  const hadReason = useRef(hasReason)
  useEffect(() => {
    if (hasReason && !hadReason.current) cloud.current?.nod('soft')
    hadReason.current = hasReason
  }, [hasReason])

  return (
    <StepScreen
      step="why"
      title="Why are you done with vaping?"
      subtitle="In your own words. When a craving hits, this is the first thing you'll see."
      continueDisabled={motivation.trim().length === 0}
      onContinue={next}
      onSkip={next}
      cloudRef={cloud}
    >
      <TextInput
        value={motivation}
        onChangeText={setMotivation}
        placeholder="I want to…"
        placeholderTextColor={Colors.textFaint}
        multiline
        maxLength={ONBOARDING_MOTIVATION_MAX_LENGTH}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        style={styles.input}
        accessibilityLabel="Your reason"
      />
      <Text style={styles.count}>
        {motivation.length}/{ONBOARDING_MOTIVATION_MAX_LENGTH}
      </Text>
      <Text style={styles.label}>Or start with</Text>
      <View style={styles.row}>
        {STARTERS.map((s) => (
          <Chip
            key={s}
            label={s}
            selected={motivation === s}
            onPress={() => {
              setMotivation(s)
              // The first reason gets its nod from the effect above.
              if (hasReason) cloud.current?.nod('soft')
            }}
          />
        ))}
      </View>
    </StepScreen>
  )
}

const styles = StyleSheet.create({
  input: {
    minHeight: 120,
    color: Colors.text,
    fontSize: 18,
    lineHeight: 25,
    padding: 18,
    paddingTop: 18,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    textAlignVertical: 'top',
  },
  count: { color: Colors.textFaint, fontSize: 12, textAlign: 'right', marginTop: 6 },
  label: { color: Colors.textFaint, fontSize: 13, marginTop: 20, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
