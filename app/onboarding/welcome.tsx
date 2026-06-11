/**
 * Welcome Step - Personal message from the founder
 */

import { GlowText } from '@/components/ui/GlowText'
import { SlideButton } from '@/components/ui/SlideButton'
import { TypewriterText } from '@/components/ui/TypewriterText'
import { Colors } from '@/constants/Colors'
import { useSettingsStore } from '@/store/settingsStore'
import { shouldPromptForConsent } from '@/utils/consent'
import { isConsentRequiredRegion } from '@/utils/region'
import { useRouter } from 'expo-router'
import { Heart } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import { Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'

// -1 = typewriter paused, waiting for the first-run privacy/consent modal to
// close (or to be determined as never-shown for non-EEA users). The same
// condition used by components/AnalyticsConsentPrompt decides when to kick off
// typing, so the user always sees a clean, full welcome screen first.
const TYPING_PENDING = -1

// DEV-ONLY: hold the upper third of the welcome screen for this long to
// reset analytics consent back to 'unset' and restart the typewriter from
// the top. Lets you re-exercise the consent-prompt → paused-typewriter flow
// without nuking AsyncStorage. Gated by __DEV__ so it's stripped from
// release builds.
const DEV_HOLD_DURATION_MS = 7000
const DEV_HOLD_AREA_HEIGHT = Dimensions.get('window').height / 3

export default function WelcomeStep() {
  const router = useRouter()
  const analyticsConsent = useSettingsStore((s) => s.analyticsConsent)
  const [typingStep, setTypingStep] = useState<number>(TYPING_PENDING)
  const [skipStep, setSkipStep] = useState<number | null>(null)

  useEffect(() => {
    // Start the typewriter once the consent prompt is no longer showing —
    // either because the user answered, or because the device region never
    // required consent in the first place (auto-granted on hydration).
    if (!shouldPromptForConsent(analyticsConsent, isConsentRequiredRegion())) {
      setTypingStep((current) => (current === TYPING_PENDING ? 0 : current))
    }
  }, [analyticsConsent])

  const handleTapToSkip = () => {
    // Only skip the currently animating step (typingStep indicates which paragraph is active)
    if (typingStep >= 0 && typingStep < 3) {
      setSkipStep(typingStep)
    }
  }

  const scale = useSharedValue(1)

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(1.18, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    )
  }, [scale])

  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }))

  // Dev-only long-hold gesture to re-arm the consent prompt without wiping
  // AsyncStorage. The progress bar gives the user feedback that the hold is
  // being detected — 7s with no visible cue feels broken.
  const devHoldProgress = useSharedValue(0)
  const triggerDevConsentReset = () => {
    useSettingsStore.getState().setAnalyticsConsent('unset')
    // Reset local typewriter state directly. router.replace to the same
    // route doesn't reliably re-mount in expo-router/React Navigation, and
    // the useEffect above will already kick typingStep to 0 once the prompt
    // is dismissed (or immediately for non-EEA users, where the prompt never
    // shows). The TypewriterText components see `start` go true → false →
    // true again, clear their text via their own effect, and restart from
    // the first character.
    setTypingStep(TYPING_PENDING)
    setSkipStep(null)
  }
  const handleDevHoldStart = () => {
    devHoldProgress.value = 0
    devHoldProgress.value = withTiming(1, { duration: DEV_HOLD_DURATION_MS }, (finished) => {
      if (finished) runOnJS(triggerDevConsentReset)()
    })
  }
  const handleDevHoldEnd = () => {
    // Quick retract on early release. If the hold actually completed, the
    // callback above already fired and re-mounted the screen.
    devHoldProgress.value = withTiming(0, { duration: 200 })
  }
  const devHoldProgressStyle = useAnimatedStyle(() => ({
    width: `${devHoldProgress.value * 100}%`,
  }))

  const handleNext = () => {
    router.replace('/onboarding/duration')
  }

  const advanceStep = (nextStep: number, delay: number = 0) => {
    if (delay === 0) {
      setTypingStep(nextStep)
    } else {
      setTimeout(() => {
        setTypingStep(nextStep)
      }, delay)
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Welcome Header */}
          <View style={styles.header}>
            <View style={styles.heartContainer}>
              <Animated.View style={animatedHeartStyle}>
                <Heart
                  size={32}
                  color={Colors.neonCyan}
                  fill={Colors.neonCyan}
                />
              </Animated.View>
            </View>
            <GlowText size="lg">Welcome</GlowText>
          </View>

          {/* Personal Message */}
          <Pressable onPress={handleTapToSkip}>
            <View style={styles.messageCard}>
              <Text style={styles.messageTitle}>A note from the founder</Text>

              <TypewriterText
                text="Hey, Yakub here. Vaping caused me to have incurable sharp pain in my chest."
                style={styles.messageText}
                start={typingStep >= 0}
                onComplete={() => advanceStep(1, 400)}
                hideCursorOnComplete={true}
                speed={24}
                skipToEnd={skipStep === 0}
              />

              <View style={styles.spacer} />

              <TypewriterText
                text="Like you, I really wanted to quit vaping, but every app I tried felt generic and just money grab."
                style={styles.messageText}
                start={typingStep >= 1}
                onComplete={() => advanceStep(2, 600)}
                hideCursorOnComplete={true}
                speed={12}
                skipToEnd={skipStep === 1}
              />

              <View style={styles.spacer} />

              <TypewriterText
                text="I built I Don't Vape for myself first – to visualize what was happening to my body."
                style={styles.messageText}
                start={typingStep >= 2}
                onComplete={() => advanceStep(3, 500)}
                hideCursorOnComplete={false}
                speed={12}
                skipToEnd={skipStep === 2}
              />

              <View style={styles.spacer} />

              {typingStep >= 3 && (
                <Animated.View entering={FadeIn.duration(800)}>
                  <Text style={styles.messageHighlight}>We&apos;ll quit together.</Text>
                  <Text style={styles.signature}>– Yakub</Text>
                </Animated.View>
              )}
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Navigation */}
      <View style={[styles.navigation, { opacity: typingStep >= 3 ? 1 : 0 }]}>
        {typingStep >= 3 && (
          <Animated.View entering={FadeIn.duration(500).delay(200)}>
            <SlideButton
              onComplete={handleNext}
              text="Slide to Begin"
            />
          </Animated.View>
        )}
      </View>

      {__DEV__ && (
        <Pressable
          style={styles.devHoldArea}
          onPressIn={handleDevHoldStart}
          onPressOut={handleDevHoldEnd}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Animated.View style={[styles.devHoldProgress, devHoldProgressStyle]} />
        </Pressable>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.spaceCharcoal,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 100, // Extra padding for button
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  heartContainer: {
    marginBottom: 16,
  },
  messageCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.2)',
    minHeight: 400, // Prevent layout jump
  },
  messageTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.neonCyan,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 20,
    textAlign: 'center',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 26,
    color: Colors.white,
    // marginBottom: 16, // Removed margin from text itself, handle with spacer or container
    opacity: 0.9,
  },
  spacer: {
    height: 16,
  },
  messageHighlight: {
    fontSize: 18,
    lineHeight: 28,
    color: Colors.healthGreen,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 8,
    textAlign: 'center',
  },
  signature: {
    fontSize: 16,
    color: Colors.subtleText,
    fontStyle: 'italic',
    textAlign: 'right',
    marginTop: 8,
  },
  navigation: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  devHoldArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: DEV_HOLD_AREA_HEIGHT,
    zIndex: 100,
    justifyContent: 'flex-start',
  },
  devHoldProgress: {
    height: 3,
    backgroundColor: Colors.neonCyan,
    opacity: 0.85,
  },
})
