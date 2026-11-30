/**
 * The image people share: the cloud, days vape-free, money not spent, the brand. Drawn
 * off-screen at 360x640 and captured at 3x (1080x1920, story size) by
 * utils/shareCard.ts. Shows only what the user chose to share; no notes.
 */
import { BRAND } from '@/constants/brand'
import { Sky } from '@/components/ui/Sky'
import { Colors, Night, Rounded } from '@/constants/Colors'
import React, { forwardRef } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'

interface ShareCardProps {
  days: number
  money: string | null
  cravingsBeaten: number
}

export const ShareCard = forwardRef<View, ShareCardProps>(function ShareCard(
  { days, money, cravingsBeaten },
  ref,
) {
  return (
    <View
      ref={ref}
      collapsable={false}
      style={styles.card}
    >
      <Sky />
      <Text style={styles.brand}>{BRAND.wordmark}</Text>
      <View style={styles.headline}>
        <Text style={styles.kicker}>I haven&apos;t vaped in</Text>
        <Text style={styles.big}>
          {days} {days === 1 ? 'day' : 'days'}
        </Text>
      </View>
      <Image
        source={SCENE}
        style={styles.scene}
      />
      <View style={styles.stats}>
        {money ? (
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: Colors.success }]}>{money}</Text>
            <Text style={styles.statLabel}>not spent on vapes</Text>
          </View>
        ) : null}
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: Night.pink }]}>{cravingsBeaten}</Text>
          <Text style={styles.statLabel}>cravings beaten</Text>
        </View>
      </View>
      <Text style={styles.tagline}>{BRAND.tagline}</Text>
    </View>
  )
})

const SCENE = require('@/assets/images/cloud/scene-interim.png')
const SCENE_RATIO = 852 / 478

const styles = StyleSheet.create({
  card: {
    width: 360,
    height: 640,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 40,
    overflow: 'hidden',
  },
  brand: {
    ...Rounded,
    color: Colors.accent,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  headline: { alignItems: 'center' },
  kicker: { ...Rounded, color: Colors.textMuted, fontSize: 19, fontWeight: '700' },
  big: { ...Rounded, color: Colors.text, fontSize: 60, fontWeight: '900', letterSpacing: -1 },
  scene: { width: 360, height: 360 / SCENE_RATIO },
  stats: { flexDirection: 'row', gap: 12, paddingHorizontal: 24 },
  stat: {
    backgroundColor: Colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  statValue: { ...Rounded, color: Colors.text, fontSize: 22, fontWeight: '900' },
  statLabel: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
  tagline: { ...Rounded, color: Colors.textMuted, fontSize: 15, fontWeight: '600' },
})
