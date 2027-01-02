import { glassRim } from '@/components/ui/Glass'
import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { Radius } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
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
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const motivation = useOnboardingStore((s) => s.motivation)
  const setMotivation = useOnboardingStore((s) => s.setMotivation)
  const next = () => router.navigate('/onboarding/triggers')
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
      subtitle="In your own words. When a craving hits, you'll see this."
      continueDisabled={motivation.trim().length === 0}
      onContinue={next}
      onSkip={() => {
        // Like the other questions: skipped means no answer is kept.
        setMotivation('')
        next()
      }}
      cloudRef={cloud}
    >
      <TextInput
        value={motivation}
        onChangeText={setMotivation}
        placeholder="I want to…"
        placeholderTextColor={colors.textFaint}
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

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    input: {
      minHeight: 120,
      color: colors.text,
      fontSize: 18,
      lineHeight: 25,
      padding: 18,
      paddingTop: 18,
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
      ...glassRim(colors.dark),
      textAlignVertical: 'top',
    },
    count: { color: colors.textFaint, fontSize: 12, textAlign: 'right', marginTop: 6 },
    label: { color: colors.textFaint, fontSize: 13, marginTop: 20, marginBottom: 10 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  })
