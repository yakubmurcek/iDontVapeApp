/**
 * Development only: one big cloud with a button for every move, and every mood
 * side by side, to judge them at a glance (open with
 * EXPO_PUBLIC_DEV_OPEN_ROUTE=/dev-cloud). `/dev-cloud?reel=1` plays all the
 * moves in order by itself, for a recording. Release builds redirect home.
 */
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { type CloudMood, MOODS } from '@/components/cloud/faceShapes'
import { Sky } from '@/components/ui/Sky'
import { Night } from '@/constants/Colors'
import { FIDGETS } from '@/utils/cloudLife'
import { Redirect, useLocalSearchParams } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'

type Move = readonly [string, (c: CloudBuddyHandle) => void]
const MOVES: readonly Move[] = [
  ['wiggle', (c) => c.wiggle()],
  ['cheer', (c) => c.cheer()],
  ['nod', (c) => c.nod('happy')],
  ...FIDGETS.map((f): Move => [f, (c) => c.fidget(f)]),
  ['sleep', (c) => c.sleep()],
]
/** Time each move gets in the reel. */
const REEL_MS = 2600

export default function DevCloud() {
  const { reel } = useLocalSearchParams<{ reel?: string }>()
  const cloud = useRef<CloudBuddyHandle>(null)
  const [now, setNow] = useState('')
  useEffect(() => {
    if (!__DEV__ || !reel) return
    let i = 0
    const t = setInterval(() => {
      const move = MOVES[i++]
      if (!move) return clearInterval(t)
      setNow(move[0])
      if (cloud.current) move[1](cloud.current)
    }, REEL_MS)
    return () => clearInterval(t)
  }, [reel])
  if (!__DEV__) return <Redirect href="/" />
  return (
    <View style={styles.screen}>
      <Sky />
      <ScrollView contentContainerStyle={styles.grid}>
        <View style={styles.stage}>
          <CloudBuddy
            ref={cloud}
            size={260}
          />
          <Text style={styles.label}>{now}</Text>
        </View>
        {MOVES.map(([name, run]) => (
          <Pressable
            key={name}
            style={styles.button}
            onPress={() => cloud.current && run(cloud.current)}
          >
            <Text style={styles.label}>{name}</Text>
          </Pressable>
        ))}
        {reel
          ? null
          : (Object.keys(MOODS) as CloudMood[]).map((m) => (
              <View
                key={m}
                style={styles.cell}
              >
                <CloudBuddy
                  size={110}
                  mood={m}
                  float={false}
                />
                <Text style={styles.label}>{m}</Text>
              </View>
            ))}
      </ScrollView>
    </View>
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
  stage: { width: '100%', alignItems: 'center', gap: 18, paddingVertical: 60 },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: '#FFFFFF1F',
  },
  cell: { alignItems: 'center', gap: 4 },
  label: { color: Night.textMuted, fontSize: 13 },
})
