/**
 * MilestoneShareCard — fixed-size 9:16 composition designed for off-screen
 * capture by react-native-view-shot. NOT meant to be visible to the user.
 *
 * Why a separate static component (rather than reusing BioTwinScene): the
 * Bio-Twin uses reanimated values that animate on mount, and view-shot
 * captures whatever is on the native tree at the moment of call. A static
 * composition guarantees a predictable frame regardless of when the user
 * taps Share.
 *
 * Sizing: rendered at SHARE_CARD_WIDTH × SHARE_CARD_HEIGHT = 540 × 960. The
 * capture util runs `captureRef` with scale 2, producing a 1080 × 1920 PNG —
 * the standard portrait size for Instagram Stories / TikTok.
 */

import { Colors } from '@/constants/Colors'
import { BRAND } from '@/constants/brand'
import { RecoveryMilestone } from '@/constants/milestones'
import { LinearGradient } from 'expo-linear-gradient'
import React, { forwardRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg'

export const SHARE_CARD_WIDTH = 540
export const SHARE_CARD_HEIGHT = 960

interface MilestoneShareCardProps {
  milestone: RecoveryMilestone
  daysClean: number
  systemIntegrity: number // 0-1
  moneySaved: number // dollars
  streak: number // days
}

const RING_SIZE = 220
const RING_STROKE = 10

/**
 * Static (non-animated) integrity ring for the share card. Mirrors
 * IntegrityRing visually but resolves to its final value immediately so the
 * captured frame is deterministic.
 */
function StaticRing({ score }: { score: number }) {
  const radius = (RING_SIZE - RING_STROKE) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, score)))
  const percentage = Math.round(score * 100)

  return (
    <View style={styles.ringWrapper}>
      <Svg
        width={RING_SIZE}
        height={RING_SIZE}
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <SvgLinearGradient
            id="shareCardGradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop
              offset="0%"
              stopColor={Colors.neonCyan}
            />
            <Stop
              offset="100%"
              stopColor={Colors.healthGreen}
            />
          </SvgLinearGradient>
        </Defs>

        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={radius}
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth={RING_STROKE}
          fill="none"
        />

        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={radius}
          stroke="url(#shareCardGradient)"
          strokeWidth={RING_STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          rotation={-90}
          origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
        />
      </Svg>

      <View style={styles.ringTextWrap}>
        <Text style={styles.ringPercentage}>{percentage}</Text>
        <Text style={styles.ringPercentSymbol}>%</Text>
        <Text style={styles.ringLabel}>RESTORED</Text>
      </View>
    </View>
  )
}

export const MilestoneShareCard = forwardRef<View, MilestoneShareCardProps>(
  function MilestoneShareCard({ milestone, daysClean, systemIntegrity, moneySaved, streak }, ref) {
    const showStreak = streak >= 2
    const showMoney = moneySaved >= 1

    return (
      <View
        ref={ref}
        collapsable={false}
        style={styles.card}
      >
        {/* Background gradient — subtle radial-ish via vertical stack. */}
        <LinearGradient
          colors={['#0F1218', '#0D0D12', '#070709']}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />

        {/* Top wordmark */}
        <View style={styles.topBar}>
          <Text style={styles.wordmark}>{BRAND.wordmark.toUpperCase()}</Text>
        </View>

        {/* Hero — days clean */}
        <View style={styles.heroBlock}>
          <Text style={styles.heroNumber}>{daysClean}</Text>
          <Text style={styles.heroLabel}>
            {daysClean === 1 ? 'DAY WITHOUT VAPING' : 'DAYS WITHOUT VAPING'}
          </Text>
        </View>

        {/* Integrity ring */}
        <View style={styles.ringBlock}>
          <StaticRing score={systemIntegrity} />
        </View>

        {/* Milestone callout */}
        <View style={styles.milestoneBlock}>
          <Text style={styles.milestoneEyebrow}>NEW MILESTONE</Text>
          <Text
            style={styles.milestoneName}
            numberOfLines={2}
          >
            {milestone.displayName}
          </Text>
          <Text
            style={styles.milestoneDescription}
            numberOfLines={3}
          >
            {milestone.description}
          </Text>
        </View>

        {/* Stats row */}
        {(showMoney || showStreak) && (
          <View style={styles.statsRow}>
            {showMoney ? (
              <View style={styles.statCell}>
                <Text style={styles.statValue}>${Math.round(moneySaved)}</Text>
                <Text style={styles.statLabel}>SAVED</Text>
              </View>
            ) : null}
            {showMoney && showStreak ? <View style={styles.statDivider} /> : null}
            {showStreak ? (
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{streak}</Text>
                <Text style={styles.statLabel}>DAY STREAK</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.tagline}>{BRAND.tagline}</Text>
        </View>
      </View>
    )
  },
)

const styles = StyleSheet.create({
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    backgroundColor: Colors.spaceCharcoal,
    overflow: 'hidden',
    paddingHorizontal: 36,
    paddingTop: 48,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  topBar: {
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 4,
    color: Colors.subtleText,
  },
  heroBlock: {
    alignItems: 'center',
    marginTop: 20,
  },
  heroNumber: {
    fontSize: 140,
    lineHeight: 150,
    fontWeight: '800',
    color: Colors.white,
    fontVariant: ['tabular-nums'],
    letterSpacing: -4,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 3,
    color: Colors.neonCyan,
    marginTop: 4,
  },
  ringBlock: {
    alignItems: 'center',
    marginTop: 8,
  },
  ringWrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringTextWrap: {
    alignItems: 'center',
  },
  ringPercentage: {
    fontSize: 56,
    fontWeight: '800',
    color: Colors.white,
    fontVariant: ['tabular-nums'],
  },
  ringPercentSymbol: {
    fontSize: 18,
    color: Colors.subtleText,
    marginTop: -8,
    fontWeight: '600',
  },
  ringLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.neonCyan,
    letterSpacing: 3,
    marginTop: 4,
  },
  milestoneBlock: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  milestoneEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2.5,
    color: Colors.healthGreen,
    marginBottom: 8,
  },
  milestoneName: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 8,
  },
  milestoneDescription: {
    fontSize: 13,
    color: Colors.subtleText,
    textAlign: 'center',
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  statCell: {
    alignItems: 'center',
    minWidth: 100,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.white,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.subtleText,
    letterSpacing: 2,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  footer: {
    alignItems: 'center',
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
    letterSpacing: 1,
    fontStyle: 'italic',
  },
})
