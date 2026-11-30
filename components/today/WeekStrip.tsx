/**
 * The last seven days as dots: filled where the user checked in, today ringed.
 */
import { Night, Rounded } from '@/constants/Colors'
import type { VapingLog } from '@/store/logsStore'
import { checkInForDay } from '@/utils/checkins'
import { Check } from 'lucide-react-native'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

const DAY_MS = 24 * 60 * 60 * 1000

export function WeekStrip({ logs, now }: { logs: VapingLog[]; now: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(now.getTime() - (6 - i) * DAY_MS))
  const done = days.filter((d) => checkInForDay(logs, d)).length
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Checked in on ${done} of the last 7 days`}
    >
      {days.map((d, i) => {
        const checked = Boolean(checkInForDay(logs, d))
        const today = i === 6
        return (
          <View
            key={i}
            style={styles.day}
          >
            <View
              style={[styles.dot, checked && styles.dotDone, today && !checked && styles.dotToday]}
            >
              {checked ? (
                <Check
                  size={14}
                  color={Night.onLilac}
                  strokeWidth={3.2}
                />
              ) : null}
            </View>
            <Text style={[styles.letter, today && styles.letterToday]}>
              {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  day: { alignItems: 'center', gap: 6 },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Night.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: Night.mint },
  dotToday: { borderWidth: 2, borderColor: Night.lilac, backgroundColor: 'transparent' },
  letter: { ...Rounded, color: Night.textFaint, fontSize: 12, fontWeight: '700' },
  letterToday: { color: Night.lilac },
})
