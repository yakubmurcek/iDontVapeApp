/** Two to four words to switch between parts of one screen, so only one part shows. */
import { Colors, Radius, Rounded } from '@/constants/Colors'
import * as Haptics from 'expo-haptics'
import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

export function Tabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <View
      style={styles.row}
      accessibilityRole="tablist"
    >
      {options.map((o) => {
        const on = o.id === value
        return (
          <Pressable
            key={o.id}
            onPress={() => {
              if (on) return
              void Haptics.selectionAsync().catch(() => {})
              onChange(o.id)
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, on && styles.on]}
          >
            <Text
              style={[styles.text, on && styles.textOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {o.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginTop: 28,
    marginBottom: 12,
    padding: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  on: { backgroundColor: Colors.surfaceRaised },
  text: { ...Rounded, color: Colors.textFaint, fontSize: 15, fontWeight: '700' },
  textOn: { color: Colors.text },
})
