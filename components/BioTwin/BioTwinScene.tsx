/**
 * BioTwinScene - Main container for the Bio-Twin visualization
 * Organs are touchable to navigate to deep-dive screens
 */

import { Colors } from '@/constants/Colors'
import { OrganType } from '@/constants/milestones'
import React from 'react'
import { Dimensions, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { BloodVessels } from './BloodVessels'
import { Heart } from './Heart'
import { HologramFrame } from './HologramFrame'
import { Lungs } from './Lungs'

const RELAPSE_DECAY_HOURS = 24

interface BioTwinSceneProps {
  recoveryProgress: number // 0-1
  height?: number
  onOrganPress?: (organ: OrganType) => void
  visualMode?: 'classic' | 'hologram'
  showFrame?: boolean
  animateFrame?: boolean
  /**
   * Hours since the user's most recent slip. When supplied and ≤
   * RELAPSE_DECAY_HOURS, a damage-red wash overlays the wireframe and decays
   * to zero — the visual telling the truth is part of the brand promise.
   * Undefined / null means no overlay (no recent relapse).
   */
  relapseHoursAgo?: number | null
}

const { width: SCREEN_WIDTH } = Dimensions.get('window')

export function BioTwinScene({
  recoveryProgress,
  height = 350,
  onOrganPress,
  visualMode = 'hologram',
  showFrame = true,
  animateFrame = true,
  relapseHoursAgo,
}: BioTwinSceneProps) {
  const isHologram = visualMode === 'hologram'
  // Honour the OS "Reduce Motion" setting (WCAG 2.3.3): drop the perpetual
  // organ/frame loops, which otherwise run unconditionally and keep the GPU
  // busy. The organs already gate all animation on these props.
  const reduceMotion = useReducedMotion()
  const lightweightHologram = (isHologram && !animateFrame) || reduceMotion

  // Damage wash opacity: peaks at 0.35 immediately post-relapse, decays
  // linearly to 0 over RELAPSE_DECAY_HOURS. Capped so the wireframe stays
  // legible — we want the user to see the wound AND the recovery.
  const damageOpacity =
    relapseHoursAgo != null && relapseHoursAgo >= 0 && relapseHoursAgo < RELAPSE_DECAY_HOURS
      ? 0.35 * (1 - relapseHoursAgo / RELAPSE_DECAY_HOURS)
      : 0

  return (
    <View style={[styles.container, { height }]}>
      <View style={styles.scene}>
        {/* Blood vessels in the background */}
        <TouchableOpacity
          style={[styles.bloodVesselsContainer, isHologram && styles.bloodVesselsContainerHolo]}
          onPress={() => onOrganPress?.('bloodVessels')}
          activeOpacity={0.7}
        >
          <BloodVessels
            recoveryProgress={recoveryProgress}
            width={SCREEN_WIDTH * 0.84}
            height={height * 0.82}
            animate={!lightweightHologram}
          />
        </TouchableOpacity>

        {/* Lungs positioned behind/around heart */}
        <TouchableOpacity
          style={styles.lungsContainer}
          onPress={() => onOrganPress?.('lungs')}
          activeOpacity={0.7}
        >
          <Lungs
            recoveryProgress={recoveryProgress}
            width={SCREEN_WIDTH * 0.84}
            height={height * 0.74}
            detailLevel={isHologram ? 'normal' : 'high'}
            animate={!lightweightHologram}
          />
        </TouchableOpacity>

        {/* Heart in the center-front */}
        <TouchableOpacity
          style={styles.heartContainer}
          onPress={() => onOrganPress?.('heart')}
          activeOpacity={0.7}
        >
          <Heart
            recoveryProgress={recoveryProgress}
            width={108}
            height={108}
            detailLevel={isHologram ? 'normal' : 'high'}
            animate={!reduceMotion}
          />
        </TouchableOpacity>
      </View>

      {showFrame && isHologram && (
        <View
          pointerEvents="none"
          style={styles.foregroundOverlay}
        >
          <HologramFrame
            progress={recoveryProgress}
            width={SCREEN_WIDTH * 0.95}
            height={height * 0.98}
            showSweep={animateFrame && !reduceMotion}
          />
        </View>
      )}

      {damageOpacity > 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.damageWash,
            { backgroundColor: Colors.damageOrange, opacity: damageOpacity },
          ]}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scene: {
    position: 'relative',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloodVesselsContainer: {
    position: 'absolute',
    top: '12%',
    alignItems: 'center',
    opacity: 0.3,
  },
  bloodVesselsContainerHolo: {
    opacity: 0.22,
  },
  lungsContainer: {
    position: 'absolute',
    top: '12%',
    alignItems: 'center',
  },
  heartContainer: {
    position: 'absolute',
    top: '27%',
    alignItems: 'center',
  },
  foregroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.78,
  },
  damageWash: {
    ...StyleSheet.absoluteFillObject,
  },
})
