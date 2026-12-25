/**
 * Button: one primary style (lilac), a quiet secondary, a text-only ghost and a
 * destructive variant. Big hit targets; haptic on press.
 */
import { glassRim } from '@/components/ui/Glass'
import type { Palette } from '@/constants/Palettes'
import { useColors } from '@/hooks/useColors'
import { LinearGradient } from 'expo-linear-gradient'
import { Radius, Rounded } from '@/constants/Colors'
import { PressableScale } from '@/components/ui/PressableScale'
import React from 'react'
import { ActivityIndicator, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warm'

interface ButtonProps {
  title: string
  onPress: () => void
  variant?: ButtonVariant
  icon?: React.ReactNode
  loading?: boolean
  disabled?: boolean
  size?: 'md' | 'lg'
  style?: StyleProp<ViewStyle>
  accessibilityHint?: string
  testID?: string
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  size = 'md',
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const colors = useColors()
  const isDisabled = disabled || loading
  const { dark } = colors
  const palette = look(variant, colors)

  return (
    <PressableScale
      onPress={onPress}
      haptic="light"
      scaleTo={0.95}
      glow={Radius.pill}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
      style={[
        styles.base,
        size === 'lg' && styles.large,
        { backgroundColor: palette.bg, borderColor: palette.border ?? 'transparent' },
        palette.fill && styles.pearl,
        palette.rim && glassRim(dark),
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {palette.fill ? (
        <LinearGradient
          colors={palette.fill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.fill}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          size="small"
          color={palette.fg}
        />
      ) : (
        <>
          {icon}
          <Text
            style={[styles.text, size === 'lg' && styles.textLarge, { color: palette.fg }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </>
      )}
    </PressableScale>
  )
}

/** Pearl and peach catch the light, so the main button reads as glass too. */
const PEARL = ['#FFFFFF', '#FFDDEE', '#D8D3FF'] as const
const PEACH = ['#FFF1E4', '#FFCFAE', '#FFBFA0'] as const

/** Bright on top, a warm glow welling up from below. */
export const PEARL_RIM = {
  boxShadow:
    'inset 0 2px 1px rgba(255,255,255,0.95), inset 0 -10px 16px -8px rgba(255,140,195,0.5), inset 0 -1px 1px rgba(255,255,255,0.7)',
}

function look(variant: ButtonVariant, colors: Palette) {
  switch (variant) {
    case 'primary':
      return { fill: PEARL, fg: colors.onAccent }
    // Solid, like primary: a dim fill read as a disabled button.
    case 'warm':
      return { fill: PEACH, fg: colors.onAccent }
    case 'secondary':
      return { bg: colors.surfaceRaised, fg: colors.text, rim: true }
    case 'danger':
      return { fg: colors.danger, border: colors.danger }
    case 'ghost':
      return { fg: colors.textMuted }
  }
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    paddingHorizontal: 22,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  large: { minHeight: 62 },
  disabled: { opacity: 0.4 },
  fill: { ...StyleSheet.absoluteFillObject, margin: -1, borderRadius: Radius.pill, ...PEARL_RIM },
  pearl: { boxShadow: '0 10px 24px -8px rgba(70,60,160,0.45)' },
  text: { ...Rounded, fontSize: 17, fontWeight: '800' },
  textLarge: { fontSize: 19 },
})
