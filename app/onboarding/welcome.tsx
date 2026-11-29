/**
 * Welcome: a short note from the founder and one Start button. No typing
 * animation; the note is readable in five seconds.
 */
import { Button } from '@/components/ui/Button'
import { Colors, Radius } from '@/constants/Colors'
import { FREE_WINDOW_HOURS } from '@/utils/quit'
import { useRouter } from 'expo-router'
import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'

const FREE_DAYS = FREE_WINDOW_HOURS / 24

export default function Welcome() {
  const router = useRouter()

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['top', 'bottom']}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.duration(500)}>
          <Text style={styles.brand}>I Don&apos;t Vape</Text>
          <Text
            style={styles.title}
            accessibilityRole="header"
          >
            Let&apos;s get you off the vape.
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.duration(500).delay(150)}
          style={styles.note}
        >
          <Text style={styles.noteText}>
            Hey, I&apos;m Jakub. Vaping left me with a sharp pain in my chest that never went away.
          </Text>
          <Text style={styles.noteText}>
            The quit apps I tried felt generic, or like they mostly wanted my money.
          </Text>
          <Text style={styles.noteText}>
            So I made the one I wanted: a clock for your vape-free time, a plan for when a craving
            hits, and nothing made up about your body.
          </Text>
          <Text style={styles.signature}>Jakub</Text>
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Start"
          size="lg"
          onPress={() => router.push('/onboarding/last-vape')}
          accessibilityHint="Five short questions"
        />
        <Text style={styles.fine}>
          5 short questions. The app is free for your first {FREE_DAYS} days.
        </Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  body: { paddingHorizontal: 24, paddingTop: 48, paddingBottom: 24 },
  brand: {
    color: Colors.accent,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: { color: Colors.text, fontSize: 34, fontWeight: '700', lineHeight: 40, marginTop: 12 },
  note: {
    marginTop: 32,
    padding: 22,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
  },
  noteText: { color: Colors.textMuted, fontSize: 17, lineHeight: 25 },
  signature: { color: Colors.text, fontSize: 17, fontWeight: '600', fontStyle: 'italic' },
  footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
  fine: { color: Colors.textFaint, fontSize: 13, textAlign: 'center' },
})
