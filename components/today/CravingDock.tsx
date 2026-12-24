/**
 * "I'm craving", pinned to the bottom of Today: the one button that must never
 * need a scroll. While a countdown is running (the sheet was closed early) it
 * says so and leads back to it.
 */
import { PressableScale } from '@/components/ui/PressableScale'
import { Night, Rounded, TABULAR } from '@/constants/Colors'
import { useSky } from '@/hooks/useDaylight'
import { useNow } from '@/hooks/useQuit'
import { useSosStore } from '@/store/sosStore'
import { formatCountdown, sosRemainingMs } from '@/utils/sos'
import { LinearGradient } from 'expo-linear-gradient'
import { Wind } from 'lucide-react-native'
import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'

/** The dock covers the list, so it stops growing before it hides half the screen. */
const MAX_TEXT_SCALE = 1.5

interface CravingDockProps {
  onPress: () => void
  bottomInset: number
  /** The dock's height, so the list can end above it. */
  onHeight: (height: number) => void
}

export function CravingDock({ onPress, bottomInset, onHeight }: CravingDockProps) {
  const sky = useSky()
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
      <LinearGradient
        colors={[`${sky.bottom}00`, sky.bottom]}
        locations={[0, 0.3]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <PressableScale
        onPress={onPress}
        haptic="medium"
        scaleTo={0.95}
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
          colors={[Night.lilac, '#F3D9F2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.button}
        >
          <Wind
            size={24}
            color={Night.onLilac}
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

const styles = StyleSheet.create({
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
    shadowColor: Night.lilacStrong,
    shadowOpacity: 0.55,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
  },
  button: {
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  text: { ...Rounded, color: Night.onLilac, fontSize: 20, fontWeight: '900', flexShrink: 1 },
})
