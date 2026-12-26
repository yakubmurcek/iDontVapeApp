/**
 * The log: every check-in, craving beaten and slip, newest first, grouped by
 * day. Tap an entry to delete it. "I slipped" is always at the bottom.
 */
import { glassRim } from '@/components/ui/Glass'
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Radius, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import {
  CRAVING_BUCKETS,
  CRAVING_TRIGGERS,
  MOODS,
  getLogTitle,
  type VapingLog,
  useLogsStore,
} from '@/store/logsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { logsByDay } from '@/utils/checkins'
import { formatClock } from '@/utils/format'
import { syncNotifications } from '@/utils/notificationSync'
import { useRouter } from 'expo-router'
import {
  CalendarCheck,
  Flag,
  MoreHorizontal,
  RotateCcw,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native'
import React, { useEffect, useMemo } from 'react'
import { Alert, Pressable, SectionList, StyleSheet, Text, View } from 'react-native'

function detail(log: VapingLog): string {
  const trigger = log.trigger
    ? CRAVING_TRIGGERS.find((t) => t.id === log.trigger)?.label
    : undefined
  switch (log.entryType) {
    case 'checkIn': {
      const c = CRAVING_BUCKETS.find((b) => b.id === log.cravings)?.label
      const m = MOODS.find((x) => x.id === log.mood)?.label
      return [
        c ? (log.cravings === 0 ? 'No cravings' : `Cravings ${c}`) : null,
        m ? `Mood ${m.toLowerCase()}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    }
    case 'cravingResisted':
      return [log.tactic, trigger].filter(Boolean).join(' · ')
    case 'relapse':
      return [trigger, log.note].filter(Boolean).join(' · ')
    default:
      return ''
  }
}

/** Each kind of entry keeps the colour it has everywhere else in the app. */
type LookColor = 'success' | 'pink' | 'warm' | 'lilac' | 'cloudGrey'
const TYPE_LOOK: Record<VapingLog['entryType'], { icon: LucideIcon; color: LookColor }> = {
  checkIn: { icon: CalendarCheck, color: 'success' },
  dailyCheckIn: { icon: CalendarCheck, color: 'success' },
  cravingResisted: { icon: ShieldCheck, color: 'pink' },
  relapse: { icon: RotateCcw, color: 'warm' },
  commit: { icon: Flag, color: 'lilac' },
}

function Icon({ type }: { type: VapingLog['entryType'] }) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const look = TYPE_LOOK[type] ?? { icon: Flag, color: 'cloudGrey' as const }
  const Glyph = look.icon
  return (
    <View style={styles.icon}>
      <Glyph
        size={22}
        color={colors[look.color]}
        strokeWidth={2.4}
      />
    </View>
  )
}

export default function Logs() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const allLogs = useLogsStore((s) => s.logs)
  // Daily commitments are a one-tap ritual, not something to review or
  // delete; listing one per day would bury the check-ins and slips.
  const logs = useMemo(() => allLogs.filter((l) => l.entryType !== 'commit'), [allLogs])
  const sections = useMemo(() => logsByDay(logs), [logs])
  const removeLog = useLogsStore((s) => s.removeLog)

  useEffect(() => {
    track(ANALYTICS_EVENTS.logsViewed, { count: logs.length })
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const confirmDelete = (log: VapingLog) => {
    Alert.alert(
      `Delete this ${getLogTitle(log.entryType).toLowerCase()}?`,
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeLog(log.id)
            // A slip moves the run; a check-in decides tonight's "close the day".
            if (log.entryType === 'relapse' || log.entryType === 'checkIn') {
              void syncNotifications()
            }
          },
        },
      ],
    )
  }

  return (
    <SheetScreen
      title="Log"
      scroll={false}
      fadeAboveFooter
      contentStyle={styles.noPad}
      footer={
        <Button
          title="I slipped"
          variant="warm"
          onPress={() => router.push('/(main)/slip')}
        />
      }
    >
      <SectionList
        sections={sections}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text
            style={styles.day}
            accessibilityRole="header"
          >
            {section.title}
          </Text>
        )}
        keyExtractor={(l) => l.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <CloudBuddy size={150} />
            <Text style={styles.empty}>
              Nothing yet. Check-ins, cravings you beat and slips show up here.
            </Text>
          </View>
        }
        renderItem={({ item, section }) => {
          const d = detail(item)
          const at = new Date(item.timestamp)
          const time = formatClock(at.getHours(), at.getMinutes())
          return (
            <Pressable
              onPress={() => confirmDelete(item)}
              onLongPress={() => confirmDelete(item)}
              accessibilityRole="button"
              accessibilityLabel={`${getLogTitle(item.entryType)}, ${section.title} ${time}${d ? `, ${d}` : ''}`}
              accessibilityHint="Asks to delete this entry"
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
            >
              <Icon type={item.entryType} />
              <View style={styles.flex}>
                <Text style={styles.title}>{getLogTitle(item.entryType)}</Text>
                <Text
                  style={styles.detail}
                  numberOfLines={2}
                >
                  {[time, d].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <MoreHorizontal
                size={18}
                color={colors.textFaint}
              />
            </Pressable>
          )
        }}
      />
    </SheetScreen>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    noPad: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
    list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
    emptyBox: { alignItems: 'center', marginTop: 48, gap: 18 },
    empty: { color: colors.textMuted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
    day: {
      ...Rounded,
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: '800',
      marginTop: 22,
      marginBottom: 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 12,
      paddingHorizontal: 16,
      marginTop: 8,
      borderRadius: Radius.md,
      backgroundColor: colors.surface,
      ...glassRim(colors.dark),
    },
    icon: {
      width: 26,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { ...Rounded, color: colors.text, fontSize: 16, fontWeight: '800' },
    detail: { color: colors.textFaint, fontSize: 13, marginTop: 2 },
  })
