/**
 * Development only: every cloud mood side by side, to judge the face at a
 * glance (open with EXPO_PUBLIC_DEV_OPEN_ROUTE=/dev-cloud). Release builds
 * redirect home.
 */
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { type CloudMood, MOODS } from '@/components/cloud/faceShapes'
import { Night } from '@/constants/Colors'
import { Redirect } from 'expo-router'
import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

export default function DevCloud() {
  if (!__DEV__) return <Redirect href="/" />
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.grid}
    >
      {(Object.keys(MOODS) as CloudMood[]).map((m) => (
        <View
          key={m}
          style={styles.cell}
        >
          <CloudBuddy
            size={160}
            mood={m}
            float={false}
          />
          <Text style={styles.label}>{m}</Text>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Night.sky },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 70,
    paddingBottom: 40,
  },
  cell: { alignItems: 'center', gap: 4 },
  label: { color: Night.textMuted, fontSize: 13 },
})
