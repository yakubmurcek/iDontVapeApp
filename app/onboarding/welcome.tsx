/**
 * Welcome: a short note from the founder and one Start button. No typing
 * animation; the note is readable in five seconds.
 */
import { CloudHero } from '@/components/today/CloudHero'
import { Button } from '@/components/ui/Button'
import { Sky } from '@/components/ui/Sky'
import { Colors, Radius, Rounded } from '@/constants/Colors'
import { useSettingsStore } from '@/store/settingsStore'
import { FREE_WINDOW_HOURS, freeHoursLeft } from '@/utils/quit'
import { useRouter } from 'expo-router'
import React from 'react'
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'

const FREE_DAYS = FREE_WINDOW_HOURS / 24

export default function Welcome() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  // Set when this iPhone has onboarded before (kept through a data reset and,
  // via the Keychain, through a reinstall). Say so before the questions, not
  // after them at the wall.
  const firstOnboardedAt = useSettingsStore((s) => s.firstOnboardedAt)
  const hoursLeft = firstOnboardedAt ? freeHoursLeft(firstOnboardedAt) : null
  const fine =
    hoursLeft === null
      ? `5 short questions. The app is free for your first ${FREE_DAYS} days.`
      : hoursLeft > 0
        ? `5 short questions. You still have ${formatFreeLeft(hoursLeft)} free on this iPhone.`
        : `5 short questions. You've used the ${FREE_DAYS} free days on this iPhone, so the app will ask you to subscribe.`

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['top', 'bottom']}
    >
      <Sky />
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.duration(600)}
          style={styles.bleed}
        >
          <CloudHero width={width} />
        </Animated.View>
        <Animated.View entering={FadeInDown.duration(500).delay(100)}>
          <Text style={styles.brand}>I Don&apos;t Vape</Text>
          <Text
            style={styles.title}
            accessibilityRole="header"
          >
            Let&apos;s get you off the vape.
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.duration(500).delay(250)}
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
        <Text style={styles.fine}>{fine}</Text>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  body: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  bleed: { marginHorizontal: -24, marginBottom: 4 },
  brand: {
    ...Rounded,
    textAlign: 'center',
    color: Colors.accent,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: {
    ...Rounded,
    textAlign: 'center',
    color: Colors.text,
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 40,
    marginTop: 8,
  },
  note: {
    marginTop: 24,
    padding: 22,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
  },
  noteText: { color: Colors.textMuted, fontSize: 17, lineHeight: 25 },
  signature: { ...Rounded, color: Colors.text, fontSize: 17, fontWeight: '800' },
  footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
  fine: { color: Colors.textFaint, fontSize: 13, textAlign: 'center' },
})

/** Never overstates: 25 hours is "1 day", 47 is "1 day", 1 is "1 hour". */
function formatFreeLeft(hours: number): string {
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    return days === 1 ? 'about 1 day' : `about ${days} days`
  }
  return hours === 1 ? '1 hour' : `${hours} hours`
}
