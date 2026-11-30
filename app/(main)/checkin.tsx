/**
 * Daily check-in: how many cravings, what mood. Ten seconds. The first time
 * it is saved, the app asks once whether to send an evening reminder; that is
 * the only place the notification prompt appears.
 */
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Colors } from '@/constants/Colors'
import {
  CRAVING_BUCKETS,
  MOODS,
  type CravingBucket,
  type Mood,
  useLogsStore,
} from '@/store/logsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { checkInForDay } from '@/utils/checkins'
import { requestPermissions } from '@/utils/notifications'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { Bell } from 'lucide-react-native'
import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

export default function CheckIn() {
  const router = useRouter()
  const existing = useLogsStore((s) => checkInForDay(s.logs, new Date()))
  const saveCheckIn = useLogsStore((s) => s.saveCheckIn)
  const [cravings, setCravings] = useState<CravingBucket | null>(existing?.cravings ?? null)
  const [mood, setMood] = useState<Mood | null>(existing?.mood ?? null)
  const [askReminder, setAskReminder] = useState(false)
  const [enabling, setEnabling] = useState(false)
  const reminderTime = useSettingsStore((s) => s.dailyReminderTime)

  const done = () => (router.canGoBack() ? router.back() : router.replace('/(main)'))

  const save = () => {
    if (cravings === null || mood === null) return
    saveCheckIn(cravings, mood)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    // Only that a check-in happened: the answers stay on the device (privacy policy, section 1).
    track(ANALYTICS_EVENTS.checkInLogged, { edited: Boolean(existing) })
    if (!useSettingsStore.getState().notificationsAsked) {
      setAskReminder(true)
      return
    }
    done()
  }

  const enableReminders = async () => {
    setEnabling(true)
    try {
      const granted = await requestPermissions()
      const settings = useSettingsStore.getState()
      settings.markNotificationsAsked()
      if (granted) {
        // The root layout reschedules everything when this flips on.
        settings.setNotificationsEnabled(true)
        track(ANALYTICS_EVENTS.notificationsEnabled, { source: 'first_check_in' })
      }
    } catch {
      useSettingsStore.getState().markNotificationsAsked()
    } finally {
      setEnabling(false)
      done()
    }
  }

  if (askReminder) {
    return (
      <SheetScreen
        title="Saved"
        footer={
          <>
            <Button
              title="Turn on reminders"
              size="lg"
              onPress={() => void enableReminders()}
              loading={enabling}
            />
            <Button
              title="Not now"
              variant="ghost"
              onPress={() => {
                useSettingsStore.getState().markNotificationsAsked()
                done()
              }}
            />
          </>
        }
      >
        <View style={styles.ask}>
          <Bell
            size={36}
            color={Colors.accent}
          />
          <Text style={styles.askTitle}>Want a nudge to check in?</Text>
          <Text style={styles.askText}>
            One reminder at {reminderTime} each evening, a heads-up before your usual craving time,
            and a note when you reach a new stage. Change it any time in Settings.
          </Text>
        </View>
      </SheetScreen>
    )
  }

  return (
    <SheetScreen
      title="How was today?"
      footer={
        <Button
          title={existing ? 'Update check-in' : 'Save check-in'}
          size="lg"
          onPress={save}
          disabled={cravings === null || mood === null}
        />
      }
    >
      <Text style={styles.q}>Cravings today</Text>
      <View style={styles.row}>
        {CRAVING_BUCKETS.map((b) => (
          <Chip
            key={b.id}
            kind="radio"
            label={b.label}
            selected={cravings === b.id}
            onPress={() => setCravings(b.id)}
            style={styles.flexChip}
          />
        ))}
      </View>

      <Text style={styles.q}>Mood</Text>
      <View style={styles.rowNoWrap}>
        {MOODS.map((m) => (
          <Chip
            key={m.id}
            kind="radio"
            label={m.label}
            selected={mood === m.id}
            onPress={() => setMood(m.id)}
            style={styles.moodChip}
          />
        ))}
      </View>

      <Text style={styles.note}>
        Vaped today?{' '}
        <Text
          style={styles.link}
          onPress={() => router.replace('/(main)/slip')}
          accessibilityRole="link"
        >
          Log a slip
        </Text>
        . Your total days and money saved stay.
      </Text>
    </SheetScreen>
  )
}

const styles = StyleSheet.create({
  q: { color: Colors.textMuted, fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flexChip: { flexGrow: 1 },
  rowNoWrap: { flexDirection: 'row', gap: 6 },
  moodChip: { flex: 1, paddingHorizontal: 2 },
  note: { color: Colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 32 },
  link: { color: Colors.warm, textDecorationLine: 'underline' },
  ask: { alignItems: 'center', paddingTop: 40, gap: 14 },
  askTitle: { color: Colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  askText: { color: Colors.textMuted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
})
