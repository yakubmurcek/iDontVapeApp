/**
 * The log: every check-in, craving beaten and slip, newest first. Long-press
 * an entry to delete it. "I slipped" is always at the bottom.
 */
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Colors, Radius } from '@/constants/Colors'
import {
  CRAVING_BUCKETS,
  CRAVING_TRIGGERS,
  MOODS,
  getLogTitle,
  type VapingLog,
  useLogsStore,
} from '@/store/logsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { relativeTime } from '@/utils/format'
import { syncNotifications } from '@/utils/notificationSync'
import { useRouter } from 'expo-router'
import { CalendarCheck, Flag, RotateCcw, Shield } from 'lucide-react-native'
import React, { useEffect } from 'react'
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'

function detail(log: VapingLog): string {
  const trigger = log.trigger
    ? CRAVING_TRIGGERS.find((t) => t.id === log.trigger)?.label
    : undefined
  switch (log.entryType) {
    case 'checkIn': {
      const c = CRAVING_BUCKETS.find((b) => b.id === log.cravings)?.label
      const m = MOODS.find((x) => x.id === log.mood)?.label
      return [c ? `Cravings ${c}` : null, m ? `Mood ${m.toLowerCase()}` : null]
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

function Icon({ type }: { type: VapingLog['entryType'] }) {
  const props = { size: 18 }
  switch (type) {
    case 'checkIn':
      return (
        <CalendarCheck
          {...props}
          color={Colors.textMuted}
        />
      )
    case 'cravingResisted':
      return (
        <Shield
          {...props}
          color={Colors.accent}
        />
      )
    case 'relapse':
      return (
        <RotateCcw
          {...props}
          color={Colors.warm}
        />
      )
    default:
      return (
        <Flag
          {...props}
          color={Colors.textMuted}
        />
      )
  }
}

export default function Logs() {
  const router = useRouter()
  const logs = useLogsStore((s) => s.logs)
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
            if (log.entryType === 'relapse') void syncNotifications()
          },
        },
      ],
    )
  }

  return (
    <SheetScreen
      title="Log"
      scroll={false}
      contentStyle={styles.noPad}
      footer={
        <Button
          title="I slipped"
          variant="warm"
          onPress={() => router.push('/(main)/slip')}
        />
      }
    >
      <FlatList
        data={logs}
        keyExtractor={(l) => l.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Nothing yet. Check-ins, cravings you beat and slips show up here.
          </Text>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => {
          const d = detail(item)
          return (
            <Pressable
              onLongPress={() => confirmDelete(item)}
              accessibilityRole="button"
              accessibilityLabel={`${getLogTitle(item.entryType)}, ${relativeTime(item.timestamp)}${d ? `, ${d}` : ''}`}
              accessibilityHint="Long press to delete"
              style={styles.row}
            >
              <View style={styles.icon}>
                <Icon type={item.entryType} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.title}>{getLogTitle(item.entryType)}</Text>
                {d ? (
                  <Text
                    style={styles.detail}
                    numberOfLines={2}
                  >
                    {d}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.time}>{relativeTime(item.timestamp)}</Text>
            </Pressable>
          )
        }}
      />
    </SheetScreen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noPad: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  list: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
  empty: { color: Colors.textMuted, fontSize: 15, lineHeight: 21, marginTop: 24 },
  sep: { height: 1, backgroundColor: Colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: Colors.text, fontSize: 16, fontWeight: '500' },
  detail: { color: Colors.textFaint, fontSize: 13, marginTop: 2 },
  time: { color: Colors.textFaint, fontSize: 13 },
})
