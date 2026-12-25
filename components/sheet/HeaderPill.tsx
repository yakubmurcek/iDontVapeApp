/** A small text button beside a sheet's close button (Share, Get help). */
import { glassRim } from '@/components/ui/Glass'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'

interface HeaderPillProps {
  title: string
  /** The full wording for VoiceOver. */
  spoken: string
  busy?: boolean
  onPress: () => void
}

export function HeaderPill({ title, spoken, busy = false, onPress }: HeaderPillProps) {
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      // 36 high to match the close button; the slop makes it a 44 pt target.
      hitSlop={{ top: 6, bottom: 6, left: 6 }}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.pill, (pressed || busy) && styles.pressed]}
    >
      <Text
        style={styles.text}
        maxFontSizeMultiplier={1.6}
      >
        {title}
      </Text>
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    pill: {
      minHeight: 36,
      justifyContent: 'center',
      paddingHorizontal: 14,
      borderRadius: 18,
      backgroundColor: colors.surfaceRaised,
      ...glassRim(colors.dark),
    },
    pressed: { opacity: 0.6 },
    text: { ...Rounded, color: colors.text, fontSize: 15, fontWeight: '700' },
  })
