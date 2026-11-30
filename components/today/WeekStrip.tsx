/**
 * The last seven days as dots: filled where the user checked in, today ringed.
 * Days are local calendar days (noon anchors), so DST never skips or repeats one.
 */
import { Night, Rounded } from '@/constants/Colors'
import type { VapingLog } from '@/store/logsStore'
import { WEEKDAY_LETTERS, checkInForDay, daysBefore } from '@/utils/checkins'
import { Check } from 'lucide-react-native'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

/** How many of the last seven local days (today included) have a check-in. */
export function checkInsThisWeek(logs: VapingLog[], now: Date): number {
  return lastSevenDays(now).filter((d) => checkInForDay(logs, d)).length
}

/** Local noon of each of the last seven days, oldest first (safe across DST). */
function lastSevenDays(now: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => daysBefore(now, 6 - i))
}

export function WeekStrip({ logs, now }: { logs: VapingLog[]; now: Date }) {
  const days = lastSevenDays(now)
  // Read out by the parent button's label; the dots are only a picture.
  return (
    <View
      style={styles.row}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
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
              {WEEKDAY_LETTERS[d.getDay()]}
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
