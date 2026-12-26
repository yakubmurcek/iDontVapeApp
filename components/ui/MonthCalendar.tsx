/**
 * A small month calendar for picking a past day (start date in Settings, "When
 * did you last vape?" in onboarding). Plain views, no native module: the days
 * after today are off, and the months stop at today and ten years back.
 */
import { Glass } from '@/components/ui/Glass'
import { Radius, Rounded, TABULAR } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { monthWeeks } from '@/utils/calendar'
import { WEEKDAY_LETTERS } from '@/utils/checkins'
import { deviceFirstWeekday } from '@/utils/locale'
import { localDateKey } from '@/utils/quit'
import * as Haptics from 'expo-haptics'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

const YEARS_BACK = 10

interface MonthCalendarProps {
  /** null = nothing picked yet. */
  value: Date | null
  onChange: (day: Date) => void
}

export function MonthCalendar({ value, onChange }: MonthCalendarProps) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const today = new Date()
  const start = value ?? today
  const [month, setMonth] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1, 12))
  const first = deviceFirstWeekday()
  const monthsAhead =
    (today.getFullYear() - month.getFullYear()) * 12 + today.getMonth() - month.getMonth()
  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1, 12))
  const todayKey = localDateKey(today)
  const picked = value ? localDateKey(value) : null

  return (
    <View style={styles.box}>
      <Glass
        radius={Radius.lg}
        kind="inset"
      />
      <View style={styles.head}>
        <Arrow
          label="Previous month"
          disabled={monthsAhead >= YEARS_BACK * 12 - 1}
          onPress={() => move(-1)}
        >
          <ChevronLeft
            size={20}
            color={colors.text}
          />
        </Arrow>
        <Text
          style={styles.month}
          accessibilityLiveRegion="polite"
        >
          {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </Text>
        <Arrow
          label="Next month"
          disabled={monthsAhead <= 0}
          onPress={() => move(1)}
        >
          <ChevronRight
            size={20}
            color={colors.text}
          />
        </Arrow>
      </View>
      <View
        style={styles.week}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_LETTERS.map((_, i) => (
          <Text
            key={i}
            style={[styles.cell, styles.letter]}
          >
            {WEEKDAY_LETTERS[(i + first) % 7]}
          </Text>
        ))}
      </View>
      {monthWeeks(month.getFullYear(), month.getMonth(), first).map((week, i) => (
        <View
          key={i}
          style={styles.week}
        >
          {week.map((day, j) => {
            if (!day)
              return (
                <View
                  key={j}
                  style={styles.cell}
                />
              )
            const key = localDateKey(day)
            const off = key > todayKey
            const on = key === picked
            return (
              <Pressable
                key={j}
                disabled={off}
                onPress={() => {
                  void Haptics.selectionAsync().catch(() => {})
                  onChange(day)
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: off }}
                accessibilityLabel={day.toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
                style={styles.cell}
              >
                <View style={[styles.day, key === todayKey && styles.today, on && styles.dayOn]}>
                  <Text
                    style={[styles.dayText, TABULAR, off && styles.dayOff, on && styles.dayTextOn]}
                    maxFontSizeMultiplier={1.4}
                  >
                    {day.getDate()}
                  </Text>
                </View>
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}

function Arrow({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string
  disabled: boolean
  onPress: () => void
  children: React.ReactNode
}) {
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.arrow, disabled && styles.arrowOff]}
    >
      {children}
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    box: {
      borderRadius: Radius.md,
      padding: 8,
      marginTop: 12,
    },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    month: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '800' },
    arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    arrowOff: { opacity: 0.25 },
    week: { flexDirection: 'row' },
    cell: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    letter: {
      ...Rounded,
      minHeight: 0,
      color: colors.textFaint,
      fontSize: 12,
      fontWeight: '700',
      textAlign: 'center',
      paddingVertical: 4,
    },
    day: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
    },
    today: { borderWidth: 1.5, borderColor: colors.borderStrong },
    dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    dayText: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '600' },
    dayOff: { opacity: 0.3 },
    dayTextOn: { color: colors.onLilac, fontWeight: '900' },
  })
