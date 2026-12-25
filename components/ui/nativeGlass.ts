import { requireOptionalNativeModule } from 'expo'
import type React from 'react'
import { Platform, type ViewProps } from 'react-native'

/**
 * iOS Liquid Glass (iOS 26+) when the native module is in the build; looked up
 * optionally, so a build without it (or an older iOS) gets the plain
 * translucent card instead of crashing.
 */
export const LIQUID_GLASS: React.ComponentType<
  ViewProps & {
    glassEffectStyle?: 'regular' | 'clear'
    colorScheme?: 'auto' | 'light' | 'dark'
    tintColor?: string
    isInteractive?: boolean
  }
> | null = (() => {
  const native = requireOptionalNativeModule<{ isLiquidGlassAvailable?: boolean }>(
    'ExpoGlassEffect',
  )
  if (Platform.OS !== 'ios' || !native?.isLiquidGlassAvailable) return null
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const glass = require('expo-glass-effect') as typeof import('expo-glass-effect')
  return glass.isGlassEffectAPIAvailable() ? glass.GlassView : null
})()
