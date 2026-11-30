import { Colors, Radius, Rounded } from '@/constants/Colors'
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

interface ChipProps {
  label: string
  selected: boolean
  onPress: () => void
  /** Multi-select chips read as checkboxes to VoiceOver; single-select as radios. */
  kind?: 'checkbox' | 'radio'
  style?: StyleProp<ViewStyle>
  /** Small picture before the label. */
  icon?: React.ReactNode
}

export function Chip({ label, selected, onPress, kind = 'checkbox', style, icon }: ChipProps) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {})
        onPress()
      }}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
    >
      {icon ? (
        <View style={styles.withIcon}>
          {icon}
          <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
        </View>
      ) : (
        <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: Colors.accentDim, borderColor: Colors.accent },
  pressed: { opacity: 0.8 },
  withIcon: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { ...Rounded, color: Colors.textMuted, fontSize: 15, fontWeight: '600' },
  textSelected: { color: Colors.accent, fontWeight: '800' },
})
