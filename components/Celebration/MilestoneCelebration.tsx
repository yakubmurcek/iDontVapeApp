/**
 * MilestoneCelebration - Full-screen modal for milestone achievements
 * Shows a dramatic "repair sequence" animation when a milestone is reached
 */

import { MilestoneShareCard } from '@/components/Celebration/MilestoneShareCard'
import { CitationButton } from '@/components/ui/CitationButton'
import { GlowText } from '@/components/ui/GlowText'
import { Colors } from '@/constants/Colors'
import { RecoveryMilestone } from '@/constants/milestones'
import { useScanStore } from '@/store/scanStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { captureAndShare } from '@/utils/shareCard'
import * as Haptics from 'expo-haptics'
import { LinearGradient } from 'expo-linear-gradient'
import { Share2 } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

interface MilestoneCelebrationProps {
  milestone: RecoveryMilestone | null
  onDismiss: () => void
}

const ORGAN_LABELS: Record<string, string> = {
  lungs: 'PULMONARY',
  heart: 'CARDIAC',
  bloodVessels: 'VASCULAR',
}

export function MilestoneCelebration({ milestone, onDismiss }: MilestoneCelebrationProps) {
  const [phase, setPhase] = useState<'scanning' | 'repairing' | 'complete'>('scanning')
  const [sharing, setSharing] = useState(false)

  // Stats sourced for the share card. Read once per render — these change
  // slowly relative to the modal lifetime, no need to subscribe per-tick.
  const getDaysSinceQuit = useUserStore((state) => state.getDaysSinceQuit)
  const getSystemIntegrity = useUserStore((state) => state.getSystemIntegrity)
  const getMoneySaved = useUserStore((state) => state.getMoneySaved)
  const incrementShareCount = useUserStore((state) => state.incrementShareCount)
  const scanStreak = useScanStore((state) => state.scanStreak)

  // Ref points at the off-screen MilestoneShareCard. captureAndShare reads
  // from this ref to produce the PNG. Untyped deliberately — `forwardRef<View>`
  // is what MilestoneShareCard exposes.
  const shareCardRef = useRef<View>(null)

  // Tracks whether the user shared this celebration, so the dismiss event can
  // report whether the share CTA converted. Reset per milestone below.
  const sharedRef = useRef(false)

  // Animated values
  const scanLineY = useSharedValue(0)
  const repairProgress = useSharedValue(0)
  const glowIntensity = useSharedValue(0)
  const damageOpacity = useSharedValue(1)

  const triggerHaptic = useCallback(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }, [])

  useEffect(() => {
    if (!milestone) return

    // Reset phase and animated values so back-to-back milestones replay from scratch
    // instead of jumping to the "complete" frame of the previous run.
    setPhase('scanning')
    scanLineY.value = 0
    damageOpacity.value = 1
    repairProgress.value = 0
    glowIntensity.value = 0
    sharedRef.current = false

    track(ANALYTICS_EVENTS.milestoneCelebrationViewed, {
      milestone_id: milestone.id,
      related_organ: milestone.relatedOrgan,
    })

    // Phase 1: Scanning (0-2s)
    scanLineY.value = withTiming(1, { duration: 2000, easing: Easing.linear })
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)

    // Phase 2: Repairing (2-4.5s)
    const repairTimer = setTimeout(() => {
      setPhase('repairing')
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      damageOpacity.value = withTiming(0, { duration: 2000 })
      repairProgress.value = withTiming(1, { duration: 2500, easing: Easing.out(Easing.cubic) })
      glowIntensity.value = withSequence(
        withTiming(1, { duration: 1500 }),
        withTiming(0.6, { duration: 1000 }),
      )
    }, 2000)

    // Phase 3: Complete (4.5s+)
    const completeTimer = setTimeout(() => {
      setPhase('complete')
      // setTimeout callback already runs on the JS thread; runOnJS is for
      // bridging from Reanimated worklets, which doesn't apply here.
      triggerHaptic()
    }, 4500)

    return () => {
      clearTimeout(repairTimer)
      clearTimeout(completeTimer)
    }
  }, [milestone, scanLineY, repairProgress, glowIntensity, damageOpacity, triggerHaptic])

  const scanLineStyle = useAnimatedStyle(() => ({
    top: `${scanLineY.value * 100}%` as `${number}%`,
    opacity: phase === 'scanning' ? 1 : 0,
  }))

  const damageStyle = useAnimatedStyle(() => ({
    opacity: damageOpacity.value,
  }))

  const repairGlowStyle = useAnimatedStyle(() => ({
    opacity: glowIntensity.value * 0.4,
    transform: [{ scale: 1 + glowIntensity.value * 0.1 }],
  }))

  const handleShare = useCallback(async () => {
    if (sharing || !milestone) return
    setSharing(true)
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    const result = await captureAndShare(shareCardRef)
    if (result.shared) {
      sharedRef.current = true
      incrementShareCount()
      track(ANALYTICS_EVENTS.milestoneShared, {
        milestone_id: milestone.id,
        related_organ: milestone.relatedOrgan,
      })
    } else if (__DEV__) {
      console.warn('[shareCard] capture/share failed:', result.error)
    }
    setSharing(false)
  }, [sharing, milestone, incrementShareCount])

  const handleDismiss = useCallback(() => {
    if (milestone) {
      track(ANALYTICS_EVENTS.milestoneCelebrationDismissed, {
        milestone_id: milestone.id,
        related_organ: milestone.relatedOrgan,
        shared: sharedRef.current,
        // Phase at dismissal: 'complete' = saw the full sequence; otherwise the
        // user backed out of the animation early.
        phase,
      })
    }
    onDismiss()
  }, [milestone, phase, onDismiss])

  if (!milestone) return null

  const organLabel = ORGAN_LABELS[milestone.relatedOrgan] || 'SYSTEM'

  // Snapshot stats for the share card. Done outside the off-screen render
  // call so the same numbers are used whether the user shares early or late
  // in the celebration phase.
  const daysClean = getDaysSinceQuit()
  const systemIntegrity = getSystemIntegrity()
  const moneySaved = getMoneySaved()

  return (
    <Modal
      visible={!!milestone}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Scan line */}
          <Animated.View style={[styles.scanLine, scanLineStyle]}>
            <LinearGradient
              colors={['transparent', Colors.neonCyan, 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.scanLineGradient}
            />
          </Animated.View>

          {/* Damage overlay (fades out during repair) */}
          <Animated.View style={[styles.damageOverlay, damageStyle]} />

          {/* Repair glow */}
          <Animated.View style={[styles.repairGlow, repairGlowStyle]} />

          {/* Header */}
          <Animated.View
            entering={FadeInDown.delay(300).duration(600)}
            style={styles.header}
          >
            <GlowText
              size="sm"
              color={phase === 'complete' ? Colors.healthGreen : Colors.neonCyan}
            >
              {phase === 'scanning'
                ? 'SCANNING...'
                : phase === 'repairing'
                  ? 'REPAIR SEQUENCE INITIATED'
                  : 'REPAIR COMPLETE'}
            </GlowText>
          </Animated.View>

          {/* Content column - flow layout for organ ring, info, and button */}
          <View style={styles.contentColumn}>
            {/* Center content */}
            <View style={styles.center}>
              {/* Organ indicator ring */}
              <View style={styles.organRing}>
                <View
                  style={[styles.organRingInner, phase === 'complete' && styles.organRingComplete]}
                >
                  <Text style={styles.organLabel}>{organLabel}</Text>
                  <GlowText
                    size="xl"
                    color={phase === 'complete' ? Colors.healthGreen : Colors.neonCyan}
                  >
                    {milestone.systemName.split('_')[0]}
                  </GlowText>
                </View>
              </View>
            </View>

            {/* Milestone info (appears after repair) */}
            {phase === 'complete' && (
              <Animated.View
                entering={FadeInUp.delay(200).duration(600)}
                style={styles.milestoneInfo}
              >
                <Text style={styles.milestoneName}>{milestone.displayName}</Text>
                <Text style={styles.milestoneDescription}>{milestone.description}</Text>
                <View style={styles.citationRow}>
                  <Text style={styles.citationLabel}>Why this number?</Text>
                  <CitationButton
                    citationKey={milestone.id}
                    claimLabel={milestone.displayName}
                    size={14}
                    color={Colors.neonCyan}
                  />
                </View>
              </Animated.View>
            )}

            {/* Action buttons — Share first because every shared milestone
                is a free acquisition channel. Continue is the secondary
                action so it doesn't compete visually. */}
            {phase === 'complete' && (
              <Animated.View
                entering={FadeIn.delay(600).duration(400)}
                style={styles.actionStack}
              >
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={handleShare}
                  disabled={sharing}
                  accessibilityRole="button"
                  accessibilityLabel="Share this milestone"
                  accessibilityState={{ disabled: sharing }}
                >
                  <LinearGradient
                    colors={[Colors.neonCyan, Colors.healthGreen]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.shareGradient}
                  >
                    <Share2
                      size={18}
                      color="#000"
                      strokeWidth={2.5}
                    />
                    <Text style={styles.shareButtonText}>
                      {sharing ? 'PREPARING…' : 'SHARE MILESTONE'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.continueButton}
                  onPress={handleDismiss}
                  accessibilityRole="button"
                  accessibilityLabel="Continue"
                >
                  <Text style={styles.continueButtonText}>Continue</Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          </View>
        </View>

        {/* Off-screen share card — laid out far left so it's in the React
            tree (and the ref is reachable by view-shot) without being
            visible. Positioned absolutely so it doesn't affect the modal's
            layout. */}
        <View
          pointerEvents="none"
          style={styles.offscreen}
        >
          <MilestoneShareCard
            ref={shareCardRef}
            milestone={milestone}
            daysClean={daysClean}
            systemIntegrity={systemIntegrity}
            moneySaved={moneySaved}
            streak={scanStreak}
          />
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    overflow: 'hidden',
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
  },
  scanLineGradient: {
    width: '100%',
    height: '100%',
  },
  damageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 59, 59, 0.05)',
  },
  repairGlow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: Colors.neonCyan,
  },
  header: {
    position: 'absolute',
    top: 120,
    alignItems: 'center',
  },
  contentColumn: {
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  organRing: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 2,
    borderColor: 'rgba(0, 240, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  organRingInner: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 240, 255, 0.03)',
  },
  organRingComplete: {
    borderColor: 'rgba(0, 255, 136, 0.3)',
    backgroundColor: 'rgba(0, 255, 136, 0.05)',
  },
  organLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.subtleText,
    letterSpacing: 2,
    marginBottom: 4,
  },
  milestoneInfo: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 40,
  },
  milestoneName: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.white,
    textAlign: 'center',
    marginBottom: 12,
  },
  milestoneDescription: {
    fontSize: 14,
    color: Colors.subtleText,
    textAlign: 'center',
    lineHeight: 22,
  },
  citationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 12,
  },
  citationLabel: {
    fontSize: 11,
    color: Colors.neonCyan,
    fontWeight: '600',
    letterSpacing: 0.5,
    textDecorationLine: 'underline',
  },
  actionStack: {
    marginTop: 32,
    alignItems: 'center',
    gap: 12,
  },
  shareButton: {
    minWidth: 240,
  },
  shareGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 28,
  },
  shareButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    letterSpacing: 2,
  },
  continueButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  continueButtonText: {
    fontSize: 13,
    color: Colors.subtleText,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  offscreen: {
    position: 'absolute',
    left: -10000,
    top: 0,
  },
})
