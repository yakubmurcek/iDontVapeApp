/**
 * Motivation step — single free-text capture of why the user is quitting.
 * Quoted back to them at SOS / craving moments and (later) used as context
 * for the AI coach. The most powerful retention surface in the app.
 *
 * Optional. Skip → empty motivation, no downstream behavior change.
 */

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Colors } from '@/constants/Colors'
import { ONBOARDING_MOTIVATION_MAX_LENGTH, useOnboardingStore } from '@/store/onboardingStore'
import { Href, useRouter } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function MotivationStep() {
  const router = useRouter()
  const stored = useOnboardingStore((state) => state.motivation)
  const setMotivation = useOnboardingStore((state) => state.setMotivation)
  const [text, setText] = useState(stored)

  const persistAndAdvance = () => {
    setMotivation(text)
    router.push('/onboarding/risk-window' as Href)
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.content}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.question}>Why are you quitting?</Text>
            <Text style={styles.subtitle}>
              Future-you reads this when a craving hits. Make it real.
            </Text>

            <Card style={styles.card}>
              <TextInput
                value={text}
                onChangeText={(t) => setText(t.slice(0, ONBOARDING_MOTIVATION_MAX_LENGTH))}
                placeholder="e.g. I want to run with my kids without losing breath."
                placeholderTextColor={Colors.subtleText}
                style={styles.textInput}
                multiline
                textAlignVertical="top"
                autoFocus
                // The keyboard covers Next on phone-size screens, and Return in a
                // multiline field only adds a newline, so testers got stuck here.
                // Return now reads "Done" and closes the keyboard instead.
                returnKeyType="done"
                submitBehavior="blurAndSubmit"
              />
              <Text style={styles.charCount}>
                {text.length}/{ONBOARDING_MOTIVATION_MAX_LENGTH}
              </Text>
            </Card>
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
                onPress={persistAndAdvance}
                style={styles.skipButton}
                accessibilityRole="button"
              >
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
              <Button
                title="Next"
                onPress={persistAndAdvance}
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
      </KeyboardAvoidingView>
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
  card: {
    paddingVertical: 14,
  },
  textInput: {
    minHeight: 130,
    color: Colors.white,
    fontSize: 15,
    lineHeight: 22,
  },
  charCount: {
    fontSize: 11,
    color: Colors.subtleText,
    textAlign: 'right',
    marginTop: 6,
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
