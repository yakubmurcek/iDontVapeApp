/**
 * Frame for one onboarding question: progress bar, back, title, body, and a
 * footer with Continue (and Skip where the answer is optional).
 *
 * The cloud sits beside the question, the same companion as on Today and in
 * every sheet. A step makes it react to a tap through `cloudRef` (a nod when
 * an answer is picked). It reacts to the tap, never to the answer itself:
 * no face judges how much someone vaped or spent.
 */
import { StatusBar } from 'expo-status-bar'
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import type { CloudMood } from '@/components/cloud/faceShapes'
import { Button } from '@/components/ui/Button'
import { Sky } from '@/components/ui/Sky'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { ONBOARDING_STEPS, type OnboardingStep } from '@/store/onboardingStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { useCloseOnce } from '@/hooks/useCloseOnce'
import { ChevronLeft } from 'lucide-react-native'
import React, { useEffect } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

interface StepScreenProps {
  step: OnboardingStep
  title: string
  subtitle?: string
  children: React.ReactNode
  onContinue: () => void
  continueLabel?: string
  continueDisabled?: boolean
  /** Shown only for optional questions. */
  onSkip?: () => void
  /** Label of the skip button (default "Skip"). */
  skipLabel?: string
  /**
   * Hide Skip but keep its room, so the footer doesn't jump (a step that has
   * just been answered and is playing its moment before it moves on).
   */
  skipHidden?: boolean
  /** Hide the back arrow (a step that has already saved something). */
  hideBack?: boolean
  /**
   * The step name in analytics, when one step shows two screens (the commit
   * step's reminder ask), so the funnel counts each screen once.
   */
  analyticsStep?: string
  /** The cloud beside the question; the step makes it react through this. */
  cloudRef?: React.Ref<CloudBuddyHandle>
  /** What the cloud feels while nothing happens (default calm). */
  cloudMood?: CloudMood
  /** No cloud beside the title (the step shows its own, bigger one). */
  hideCloud?: boolean
}

/** The cloud beside a question, in points. */
const CLOUD_SIZE = 92

export function StepScreen({
  step,
  title,
  subtitle,
  children,
  onContinue,
  continueLabel = 'Continue',
  continueDisabled = false,
  onSkip,
  skipLabel = 'Skip',
  skipHidden = false,
  hideBack = false,
  analyticsStep,
  cloudRef,
  cloudMood = 'calm',
  hideCloud = false,
}: StepScreenProps) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const back = useCloseOnce('/onboarding')
  // Earlier steps stay mounted under this one: their clouds rest.
  // Large accessibility text: the cloud goes above the question, so the
  // question keeps the full width (as on the Extra help screen).
  const stacked = useWindowDimensions().fontScale > 1.5
  const index = ONBOARDING_STEPS.indexOf(step)
  const progress = (index + 1) / ONBOARDING_STEPS.length
  const eventStep = analyticsStep ?? step

  useEffect(() => {
    track(ANALYTICS_EVENTS.onboardingStepViewed, { step: eventStep, index })
  }, [eventStep, index])

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['top', 'bottom']}
    >
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Sky />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          {hideBack ? (
            <View style={styles.back} />
          ) : (
            <Pressable
              onPress={back}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={styles.back}
            >
              <ChevronLeft
                size={26}
                color={colors.textMuted}
              />
            </Pressable>
          )}
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityLabel={`Question ${index + 1} of ${ONBOARDING_STEPS.length}`}
          >
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
          <View style={styles.back} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* The title stays first for VoiceOver; column-reverse draws the cloud above it. */}
          <View style={[styles.titleRow, stacked && styles.titleStacked]}>
            <Text
              style={[styles.title, !stacked && styles.flex]}
              accessibilityRole="header"
            >
              {title}
            </Text>
            {hideCloud ? null : (
              // Decoration for VoiceOver, like the Today hero: no extra stop
              // between the question and its answers.
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <CloudBuddy
                  ref={cloudRef}
                  size={CLOUD_SIZE}
                  mood={cloudMood}
                />
              </View>
            )}
          </View>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.content}>{children}</View>
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title={continueLabel}
            onPress={() => {
              track(ANALYTICS_EVENTS.onboardingStepCompleted, { step: eventStep, index })
              onContinue()
            }}
            disabled={continueDisabled}
            size="lg"
          />
          {onSkip ? (
            <View
              style={skipHidden ? styles.hidden : null}
              pointerEvents={skipHidden ? 'none' : 'auto'}
              accessibilityElementsHidden={skipHidden}
              importantForAccessibility={skipHidden ? 'no-hide-descendants' : 'auto'}
            >
              <Button
                title={skipLabel}
                variant="ghost"
                disabled={skipHidden}
                onPress={() => {
                  track(ANALYTICS_EVENTS.onboardingStepSkipped, { step: eventStep, index })
                  onSkip()
                }}
              />
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 8,
      gap: 12,
    },
    back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    track: {
      flex: 1,
      height: 8,
      borderRadius: Radius.pill,
      backgroundColor: colors.track,
      overflow: 'hidden',
    },
    fill: { height: '100%', backgroundColor: colors.accent, borderRadius: Radius.pill },
    body: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    titleStacked: { flexDirection: 'column-reverse', alignItems: 'flex-start' },
    title: { ...Rounded, color: colors.text, fontSize: 32, fontWeight: '800', lineHeight: 38 },
    subtitle: { color: colors.textMuted, fontSize: 16, lineHeight: 23, marginTop: 10 },
    content: { marginTop: 28 },
    footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 4 },
    hidden: { opacity: 0 },
  })
