/**
 * Button: one primary style (mint), a quiet secondary, a text-only ghost and a
 * destructive variant. Big hit targets; haptic on press.
 */
import { Colors, Radius } from '@/constants/Colors'
import * as Haptics from 'expo-haptics'
import React from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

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

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress()
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.large,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && !isDisabled && styles.pressed,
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
    </Pressable>
  )
}

const PALETTES: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: Colors.accent, fg: Colors.onAccent, border: Colors.accent },
  secondary: { bg: Colors.surfaceRaised, fg: Colors.text, border: Colors.border },
  ghost: { bg: 'transparent', fg: Colors.textMuted, border: 'transparent' },
  danger: { bg: 'transparent', fg: Colors.danger, border: 'rgba(232, 104, 93, 0.4)' },
  warm: { bg: Colors.warmDim, fg: Colors.warm, border: 'rgba(240, 179, 106, 0.3)' },
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  large: { minHeight: 60, borderRadius: Radius.lg },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.4 },
  text: { fontSize: 16, fontWeight: '600' },
  textLarge: { fontSize: 18 },
})
