/**
 * Welcome: a short note from the founder and one Start button. No typing
 * animation; the note is readable in five seconds.
 *
 * The whole screen fits without scrolling: the cloud gives up height until the
 * note clears the Start button, down to a floor. Only below that floor (very
 * small phones, large Dynamic Type) does the page scroll.
 */
import { rise } from '@/components/ui/rise'
import { Glass } from '@/components/ui/Glass'
import { CloudHero, HERO_RATIO } from '@/components/today/CloudHero'
import { Button } from '@/components/ui/Button'
import { Sky } from '@/components/ui/Sky'
import { Night, Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { useSettingsStore } from '@/store/settingsStore'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { freeHoursLeft } from '@/utils/quit'
import { welcomeFinePrint } from '@/utils/welcomeCopy'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'

/** The cloud never shrinks below this share of its full height. */
const MIN_HERO_SHARE = 0.55
/**
 * How much taller than its slot the scene is drawn: its top is empty sky, which
 * may slide up under the status bar. On most iPhones that keeps it as wide as
 * the screen; a scene that still ends up narrower gets soft sides.
 */
const HERO_OVERLAP = 1.14
/** Above the scene, under the status bar. */
const BODY_PAD_TOP = 8
/** That, plus body paddingBottom and bleed marginBottom. */
const BODY_PAD_Y = BODY_PAD_TOP + 16 + 4

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default function Welcome() {
  const styles = useStyles(makeStyles)
  // A forced break only while each half still fits on a line.
  const { fontScale } = useWindowDimensions()
  const router = useRouter()
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  // Height the scroll area gets, and the height of everything under the cloud.
  const [boxHeight, setBoxHeight] = useState(0)
  const [textHeight, setTextHeight] = useState(0)
  const fullHeroHeight = width / HERO_RATIO
  const heroHeight =
    boxHeight && textHeight
      ? clamp(
          boxHeight - insets.top - textHeight - BODY_PAD_Y,
          fullHeroHeight * MIN_HERO_SHARE,
          fullHeroHeight,
        )
      : fullHeroHeight
  const drawnHeight = Math.min(fullHeroHeight, heroHeight * HERO_OVERLAP)
  // Set when this iPhone has onboarded before (kept through a data reset and,
  // via the Keychain, through a reinstall). Say so before the questions, not
  // after them at the wall.
  const firstOnboardedAt = useSettingsStore((s) => s.firstOnboardedAt)
  const hoursLeft = firstOnboardedAt ? freeHoursLeft(firstOnboardedAt) : null
  const plans = useSubscriptionStore((s) => s.plans)
  const status = useSubscriptionStore((s) => s.status)
  const fine = welcomeFinePrint({ hoursLeft, plans, status })

  return (
    <SafeAreaView
      style={styles.safe}
      // The scroll area reaches the top of the screen: the scene slides under the status bar.
      edges={['bottom']}
    >
      <Sky
        open
        solid={0.45}
      />
      <ScrollView
        contentContainerStyle={[styles.body, { paddingTop: insets.top + BODY_PAD_TOP }]}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setBoxHeight(e.nativeEvent.layout.height)}
      >
        <Animated.View
          entering={FadeInDown.duration(600)}
          style={[styles.bleed, { marginTop: heroHeight - drawnHeight }]}
        >
          <CloudHero
            width={drawnHeight * HERO_RATIO}
            softSides={drawnHeight < fullHeroHeight}
          />
        </Animated.View>
        <View onLayout={(e) => setTextHeight(e.nativeEvent.layout.height)}>
          <Animated.View entering={FadeInDown.duration(500).delay(100)}>
            <Text style={styles.brand}>I Don&apos;t Vape</Text>
            <Text
              style={styles.title}
              accessibilityRole="header"
            >
              {`Let's get you${fontScale > 1.35 ? ' ' : '\n'}off the vape.`}
            </Text>
          </Animated.View>

          <Animated.View
            entering={rise(150)}
            style={styles.note}
          >
            <Glass
              radius={Radius.lg}
              dense
            />
            <Text
              style={styles.noteText}
              lineBreakStrategyIOS="push-out"
            >
              Hey, I&apos;m Jakub. Vaping left me with a sharp pain in my chest that never went
              away.
            </Text>
            <Text
              style={styles.noteText}
              lineBreakStrategyIOS="push-out"
            >
              The quit apps I tried felt generic, or like they mostly wanted my money.
            </Text>
            <Text
              style={styles.noteText}
              lineBreakStrategyIOS="push-out"
            >
              So I made the one I wanted: a clock for your vape-free time, a plan for when a craving
              hits, and nothing made up about your body.
            </Text>
            <Text style={styles.signature}>Jakub</Text>
          </Animated.View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Start"
          size="lg"
          onPress={() => router.navigate('/onboarding/last-vape')}
          accessibilityHint="Five short questions"
        />
        <Text style={styles.fine}>{fine}</Text>
      </View>
    </SafeAreaView>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    body: { paddingHorizontal: 24, paddingBottom: 16 },
    bleed: { marginHorizontal: -24, marginBottom: 4, alignItems: 'center' },
    brand: {
      ...Rounded,
      textAlign: 'center',
      color: Night.text,
      fontSize: 14,
      fontWeight: '800',
      letterSpacing: 1.4,
      textTransform: 'uppercase',
    },
    title: {
      ...Rounded,
      textAlign: 'center',
      color: Night.text,
      fontSize: 32,
      fontWeight: '900',
      lineHeight: 38,
      marginTop: 6,
    },
    note: {
      marginTop: 18,
      paddingHorizontal: 20,
      paddingVertical: 18,
      borderRadius: Radius.lg,
      gap: 10,
    },
    noteText: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
    signature: { ...Rounded, color: colors.text, fontSize: 17, fontWeight: '800' },
    footer: { paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
    fine: { color: colors.textMuted, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  })
