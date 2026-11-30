/**
 * Cravings per day from the daily check-ins: one bar per day, height by
 * bucket (none, 1-2, 3-5, 6+). Days without a check-in show a faint dot.
 */
import { Colors } from '@/constants/Colors'
import { CRAVING_BUCKETS } from '@/store/logsStore'
import type { CravingDay } from '@/utils/checkins'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

const HEIGHT = 96

export function CravingChart({ days }: { days: CravingDay[] }) {
  const summary = days
    .map((d) =>
      d.bucket === null ? null : `${d.dateKey}: ${CRAVING_BUCKETS[d.bucket].label} cravings`,
    )
    .filter(Boolean)
    .join(', ')

  return (
    <View
      accessible
      accessibilityLabel={summary ? `Cravings per day. ${summary}` : 'No check-ins yet'}
    >
      <View style={styles.chart}>
        {days.map((d) => (
          <View
            key={d.dateKey}
            style={styles.col}
          >
            <View style={styles.barArea}>
              {d.bucket === null ? (
                <View style={styles.dot} />
              ) : (
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(6, ((d.bucket + 0.4) / 3.4) * HEIGHT),
                      backgroundColor: d.bucket >= 2 ? Colors.warm : Colors.success,
                    },
                  ]}
                />
              )}
            </View>
            <Text style={styles.day}>{d.weekday}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Text style={styles.legendText}>none</Text>
        <Text style={styles.legendText}>6+ a day</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  col: { flex: 1, alignItems: 'center' },
  barArea: { height: HEIGHT, justifyContent: 'flex-end', alignItems: 'center', width: '100%' },
  bar: { width: '70%', borderRadius: 8 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.borderStrong },
  day: { color: Colors.textFaint, fontSize: 11, marginTop: 6 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  legendText: { color: Colors.textFaint, fontSize: 11 },
})
