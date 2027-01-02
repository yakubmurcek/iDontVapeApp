/**
 * What pulls them back, then an if-then plan for their top picks ("When
 * stress hits, I'll take a walk"): the best-supported technique an app can
 * deliver (docs/psychology.md, utils/plans.ts). Plans are optional and live
 * on this screen, so onboarding keeps the same number of steps.
 */
import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import {
  CRAVING_TRIGGERS,
  TACTICS,
  type CravingTrigger,
  type Tactic,
  tacticChip,
} from '@/store/logsStore'
import { useOnboardingStore } from '@/store/onboardingStore'
import { onboardingPlanTriggers, planPrompt } from '@/utils/plans'
import { useRouter } from 'expo-router'
import React, { useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

export default function Triggers() {
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const triggers = useOnboardingStore((s) => s.triggers)
  const plans = useOnboardingStore((s) => s.plans)
  const setTriggers = useOnboardingStore((s) => s.setTriggers)
  const setPlan = useOnboardingStore((s) => s.setPlan)
  const next = () => router.navigate('/onboarding/when')
  const cloud = useRef<CloudBuddyHandle>(null)

  const toggle = (id: CravingTrigger) => {
    const picked = !triggers.includes(id)
    setTriggers(picked ? [...triggers, id] : triggers.filter((t) => t !== id))
    if (picked) cloud.current?.nod('happy')
  }

  // A plan is the step that matters most here: the cloud is glad of it.
  const pickPlan = (trigger: CravingTrigger, tactic: Tactic) => {
    const on = plans[trigger] !== tactic
    setPlan(trigger, on ? tactic : null)
    if (on) cloud.current?.wiggle('happy')
  }

  const planFor = onboardingPlanTriggers(triggers)

  return (
    <StepScreen
      step="triggers"
      title="What pulls you back to it?"
      subtitle="Pick any. Then decide what you'll do instead, so the moment doesn't decide for you."
      onContinue={next}
      onSkip={() => {
        setTriggers([])
        next()
      }}
      continueDisabled={triggers.length === 0}
      cloudRef={cloud}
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

      {planFor.map((trigger) => (
        <Animated.View
          key={trigger}
          entering={FadeInDown.duration(300)}
          style={styles.plan}
        >
          <Text style={styles.prompt}>{planPrompt(trigger)}</Text>
          <View
            style={styles.row}
            accessibilityRole="radiogroup"
            accessibilityLabel={planPrompt(trigger)}
          >
            {TACTICS.map((t) => (
              <Chip
                key={t}
                kind="radio"
                label={tacticChip(t)}
                selected={plans[trigger] === t}
                onPress={() => pickPlan(trigger, t)}
              />
            ))}
          </View>
        </Animated.View>
      ))}
    </StepScreen>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    plan: { marginTop: 28 },
    prompt: { ...Rounded, color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 12 },
  })
