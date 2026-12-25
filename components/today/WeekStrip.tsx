/**
 * The last seven days as dots: filled where the user checked in, today ringed.
 * Days are local calendar days (noon anchors), so DST never skips or repeats one.
 */
import { Gem } from '@/components/ui/Gem'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import type { VapingLog } from '@/store/logsStore'
import { WEEKDAY_LETTERS, checkInForDay, lastSevenDays } from '@/utils/checkins'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

export { checkInsThisWeek } from '@/utils/checkins'

export function WeekStrip({ logs, now }: { logs: VapingLog[]; now: Date }) {
  const styles = useStyles(makeStyles)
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
            {checked ? (
              <Gem
                color="mint"
                size={16}
              />
            ) : (
              <View style={[styles.dot, today && styles.dotToday]} />
            )}
            <Text style={[styles.letter, today && styles.letterToday]}>
              {WEEKDAY_LETTERS[d.getDay()]}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 20,
      paddingHorizontal: 6,
    },
    day: { alignItems: 'center', gap: 6 },
    dot: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.track,
      boxShadow: 'inset 0 1.5px 2px rgba(40,50,130,0.22)',
    },
    dotToday: { borderWidth: 2, borderColor: colors.lilac, backgroundColor: 'transparent' },
    letter: { ...Rounded, color: colors.textFaint, fontSize: 12, fontWeight: '700' },
    letterToday: { color: colors.lilac },
  })
