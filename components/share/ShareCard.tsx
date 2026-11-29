/**
 * The image people share: days vape-free, money not spent, the brand. Drawn
 * off-screen at 360x640 and captured at 3x (1080x1920, story size) by
 * utils/shareCard.ts. Shows only what the user chose to share; no notes.
 */
import { BRAND } from '@/constants/brand'
import { Colors } from '@/constants/Colors'
import React, { forwardRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'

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
      <Text style={styles.brand}>{BRAND.wordmark}</Text>
      <View style={styles.ring}>
        <Text style={styles.big}>{days}</Text>
        <Text style={styles.caption}>{days === 1 ? 'day vape-free' : 'days vape-free'}</Text>
      </View>
      <View style={styles.stats}>
        {money ? (
          <View style={styles.stat}>
            <Text style={styles.statValue}>{money}</Text>
            <Text style={styles.statLabel}>not spent on vapes</Text>
          </View>
        ) : null}
        <View style={styles.stat}>
          <Text style={styles.statValue}>{cravingsBeaten}</Text>
          <Text style={styles.statLabel}>cravings beaten</Text>
        </View>
      </View>
      <Text style={styles.tagline}>{BRAND.tagline}</Text>
    </View>
  )
})

const styles = StyleSheet.create({
  card: {
    width: 360,
    height: 640,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 56,
    paddingHorizontal: 32,
  },
  brand: {
    color: Colors.accent,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  ring: {
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 10,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  big: { color: Colors.text, fontSize: 80, fontWeight: '700', letterSpacing: -2 },
  caption: { color: Colors.textMuted, fontSize: 17, marginTop: -4 },
  stats: { flexDirection: 'row', gap: 12 },
  stat: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  statValue: { color: Colors.text, fontSize: 22, fontWeight: '700' },
  statLabel: { color: Colors.textFaint, fontSize: 12, marginTop: 2 },
  tagline: { color: Colors.textMuted, fontSize: 15 },
})
