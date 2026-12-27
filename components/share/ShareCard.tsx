/**
 * The image people share: the cloud, days vape-free, money saved, the brand. Drawn
 * off-screen at 360x640 and captured at 3x (1080x1920, story size) by
 * utils/shareCard.ts. Shows only what the user chose to share; no notes.
 *
 * The cloud is the same one as in the app: the faceless body over the sky and
 * rock, with its live face held still in a proud smile (the flat scene
 * picture still has the old painted face). The layers are the same size as
 * the scene, so they stack at the same frame.
 */
import { CloudFace } from '@/components/cloud/CloudFace'
import { BRAND } from '@/constants/brand'
import { NightSky } from '@/components/ui/NightSky'
import { Colors, Night, Rounded } from '@/constants/Colors'
import { shareHeadline } from '@/utils/format'
import React, { forwardRef } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'

interface ShareCardProps {
  /** The current run. */
  runMs: number
  money: string | null
  cravingsBeaten: number
}

export const ShareCard = forwardRef<View, ShareCardProps>(function ShareCard(
  { runMs, money, cravingsBeaten },
  ref,
) {
  const { kicker, big } = shareHeadline(runMs)
  return (
    <View
      ref={ref}
      collapsable={false}
      style={styles.card}
    >
      <NightSky light="dusk" />
      <Text style={styles.brand}>{BRAND.wordmark}</Text>
      <View style={styles.headline}>
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.big}>{big}</Text>
      </View>
      <View style={styles.scene}>
        <Image
          source={BACKDROP}
          style={styles.layer}
        />
        <Image
          source={SHADOW}
          style={styles.layer}
        />
        <Image
          source={BODY}
          style={styles.layer}
        />
        <CloudFace
          mood="proud"
          still
          blinks={false}
        />
      </View>
      <View style={styles.stats}>
        {money ? (
          <View style={styles.stat}>
            <Text style={[styles.statValue, { color: Colors.success }]}>{money}</Text>
            <Text style={styles.statLabel}>saved by not vaping</Text>
          </View>
        ) : null}
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: Night.pink }]}>{cravingsBeaten}</Text>
          <Text style={styles.statLabel}>
            {cravingsBeaten === 1 ? 'craving beaten' : 'cravings beaten'}
          </Text>
        </View>
      </View>
      <Text style={styles.tagline}>{BRAND.tagline}</Text>
    </View>
  )
})

const BACKDROP = require('@/assets/images/cloud/scene-backdrop-dusk.png')
const SHADOW = require('@/assets/images/cloud/cloud-shadow.png')
const BODY = require('@/assets/images/cloud/cloud-body-blank.png')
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
  layer: { position: 'absolute', left: 0, top: 0, width: 360, height: 360 / SCENE_RATIO },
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
