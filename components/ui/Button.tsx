/**
 * Button: one primary style (lilac), a quiet secondary, a text-only ghost and a
 * destructive variant. Big hit targets; haptic on press.
 */
import { Colors, Radius, Rounded } from '@/constants/Colors'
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
  const isDisabled = disabled || loading
  const palette = PALETTES[variant]

  return (
    <PressableScale
      onPress={onPress}
      haptic="light"
      scaleTo={0.95}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
      style={[
        styles.base,
        size === 'lg' && styles.large,
        { backgroundColor: palette.bg, borderColor: palette.border },
        isDisabled && styles.disabled,
        style,
      ]}
    >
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

const PALETTES: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: Colors.accent, fg: Colors.onAccent, border: Colors.accent },
  secondary: { bg: Colors.surfaceRaised, fg: Colors.text, border: Colors.border },
  ghost: { bg: 'transparent', fg: Colors.textMuted, border: 'transparent' },
  danger: { bg: 'transparent', fg: Colors.danger, border: 'rgba(255, 138, 128, 0.4)' },
  // Solid, like primary: a dim fill read as a disabled button.
  warm: { bg: Colors.warm, fg: Colors.onAccent, border: Colors.warm },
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
  text: { ...Rounded, fontSize: 17, fontWeight: '800' },
  textLarge: { fontSize: 19 },
})
