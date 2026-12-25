/**
 * "I'm craving", pinned to the bottom of Today: the one button that must never
 * need a scroll. While a countdown is running (the sheet was closed early) it
 * says so and leads back to it.
 */
import { PressableScale } from '@/components/ui/PressableScale'
import { Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { DriftingCloud } from '@/components/ui/Cloudscape'
import { PEARL_RIM } from '@/components/ui/Button'
import { AIR } from '@/constants/Air'
import { useDaylight } from '@/hooks/useDaylight'
import { useNow } from '@/hooks/useQuit'
import { useSosStore } from '@/store/sosStore'
import { formatCountdown, sosRemainingMs } from '@/utils/sos'
import { LinearGradient } from 'expo-linear-gradient'
import { Wind } from 'lucide-react-native'
import React, { useEffect } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'

/** Lifts the painting so its crest shows over the button, not behind it. */
const BANK_TOP = -72

/** The dock covers the list, so it stops growing before it hides half the screen. */
const MAX_TEXT_SCALE = 1.5

interface CravingDockProps {
  onPress: () => void
  bottomInset: number
  /** Off under the paywall, so its cloud rests. */
  active: boolean
  /** The dock's height, so the list can end above it. */
  onHeight: (height: number) => void
}

export function CravingDock({ active, onPress, bottomInset, onHeight }: CravingDockProps) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const air = AIR[useDaylight()]
  const foot = air.foot.open
  const { width } = useWindowDimensions()
  const startedAt = useSosStore((s) => s.startedAt)
  const end = useSosStore((s) => s.end)
  // A countdown nobody answered ends by itself, so the button goes back to normal.
  useEffect(() => {
    if (startedAt === null) return
    const timer = setTimeout(end, sosRemainingMs(startedAt, Date.now()))
    return () => clearTimeout(timer)
  }, [startedAt, end])
  return (
    <View
      style={[styles.dock, { paddingBottom: Math.max(12, bottomInset) }]}
      pointerEvents="box-none"
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      {/* The button lies in a bank of cloud; the list sinks into it. */}
      <View
        style={styles.bank}
        pointerEvents="none"
      >
        <LinearGradient
          colors={[`${foot}00`, foot]}
          locations={[0.3, 0.8]}
          style={StyleSheet.absoluteFill}
        />
        <DriftingCloud
          art="bank"
          active={active}
          width={width * 1.55}
          drift={-16}
          seconds={12}
          opacity={air.clouds}
          style={{ left: -width * 0.09, top: BANK_TOP }}
        />
      </View>
      <PressableScale
        onPress={onPress}
        haptic="medium"
        scaleTo={0.95}
        glow={32}
        accessibilityRole="button"
        accessibilityLabel={startedAt === null ? "I'm craving" : 'Keep riding it out'}
        accessibilityHint={
          startedAt === null
            ? 'Opens a 15 minute plan to ride out the craving'
            : 'Goes back to your craving countdown'
        }
        style={styles.shadow}
      >
        <LinearGradient
          colors={['#FFFFFF', '#FFD3E8', '#D3CDFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.button}
        >
          <Wind
            size={24}
            color={colors.onAccent}
            strokeWidth={2.4}
          />
          {startedAt === null ? (
            <Text
              style={styles.text}
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
            >
              I&apos;m craving
            </Text>
          ) : (
            <RunningLabel startedAt={startedAt} />
          )}
        </LinearGradient>
      </PressableScale>
    </View>
  )
}

/** Its own component, so only this text re-renders every second. */
function RunningLabel({ startedAt }: { startedAt: number }) {
  const styles = useStyles(makeStyles)
  const left = sosRemainingMs(startedAt, useNow(1000).getTime())
  return (
    <Text
      style={[styles.text, TABULAR]}
      maxFontSizeMultiplier={MAX_TEXT_SCALE}
    >
      Keep riding it out · {formatCountdown(left)}
    </Text>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    bank: { ...StyleSheet.absoluteFillObject, top: -24, overflow: 'hidden' },
    dock: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 20,
      paddingTop: 40,
    },
    shadow: {
      borderRadius: 32,
      shadowColor: colors.lilacStrong,
      shadowOpacity: 0.55,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 6 },
    },
    button: {
      ...PEARL_RIM,
      minHeight: 64,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 32,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    text: { ...Rounded, color: colors.onAccent, fontSize: 20, fontWeight: '900', flexShrink: 1 },
  })
