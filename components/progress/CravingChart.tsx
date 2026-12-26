/**
 * Cravings per day from the daily check-ins: one bar per day on a labelled
 * scale (none, 1-2, 3-5, 6+), today's letter lit. A day without a check-in
 * shows a faint dot, explained under the chart when there is one.
 */
import { GemFill, gemShadow } from '@/components/ui/Gem'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { CRAVING_BUCKETS } from '@/store/logsStore'
import type { CravingDay } from '@/utils/checkins'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'

const HEIGHT = 96
/** Room above the top line for half of its label. */
const TOP = 8
const AXIS_WIDTH = 38
const STEP = HEIGHT / (CRAVING_BUCKETS.length - 1)

export function CravingChart({ days }: { days: CravingDay[] }) {
  const styles = useStyles(makeStyles)
  const summary = days
    .map((d) =>
      d.bucket === null ? null : `${d.dateKey}: ${CRAVING_BUCKETS[d.bucket].label} cravings`,
    )
    .filter(Boolean)
    .join(', ')
  const hasGap = days.some((d, i) => d.bucket === null && i < days.length - 1)

  return (
    <View
      accessible
      accessibilityLabel={summary ? `Cravings per day. ${summary}` : 'No check-ins yet'}
    >
      <View style={styles.plot}>
        {CRAVING_BUCKETS.map((b) => (
          <View
            key={b.id}
            style={[styles.line, { bottom: b.id * STEP }]}
          >
            <Text
              style={styles.axis}
              maxFontSizeMultiplier={1.2}
            >
              {b.label}
            </Text>
            <View style={styles.rule} />
          </View>
        ))}
        <View style={styles.bars}>
          {days.map((d) => (
            <View
              key={d.dateKey}
              style={styles.col}
            >
              {d.bucket === null ? (
                <View style={styles.dot} />
              ) : (
                <View style={[styles.bar, { height: Math.max(8, d.bucket * STEP) }]}>
                  <GemFill
                    color={d.bucket >= 2 ? 'peach' : 'mint'}
                    radius={6}
                  />
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { borderRadius: 6 },
                      gemShadow(d.bucket >= 2 ? 'peach' : 'mint', 14),
                    ]}
                  />
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
      <View style={styles.days}>
        {days.map((d, i) => (
          <Text
            key={d.dateKey}
            style={[styles.day, i === days.length - 1 && styles.today]}
            maxFontSizeMultiplier={1.2}
          >
            {d.weekday}
          </Text>
        ))}
      </View>
      {hasGap ? (
        <View style={styles.legend}>
          <View style={styles.legendDot} />
          <Text style={styles.legendText}>No check-in that day</Text>
        </View>
      ) : null}
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    plot: { height: HEIGHT + TOP },
    line: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: 16,
      marginBottom: -8,
      flexDirection: 'row',
      alignItems: 'center',
    },
    axis: {
      ...Rounded,
      width: AXIS_WIDTH,
      color: colors.textFaint,
      fontSize: 12,
      fontWeight: '600',
    },
    rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
    bars: {
      position: 'absolute',
      left: AXIS_WIDTH,
      right: 0,
      bottom: 0,
      height: HEIGHT,
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 4,
    },
    col: { flex: 1, alignItems: 'center' },
    bar: { width: '70%', borderRadius: 8 },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.textFaint,
      marginBottom: 6,
    },
    days: { flexDirection: 'row', gap: 4, marginLeft: AXIS_WIDTH, marginTop: 10 },
    day: { flex: 1, color: colors.textFaint, fontSize: 12, textAlign: 'center' },
    today: { color: colors.accent, fontWeight: '800' },
    legend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    legendDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textFaint },
    legendText: { color: colors.textFaint, fontSize: 13 },
  })
