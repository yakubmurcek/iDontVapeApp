/**
 * Daily check-in: how many cravings, what mood. Ten seconds. Saving it closes
 * the day (the end of the daily loop on Today, which adds a star to the sky).
 *
 * The reminder ask lives at the end of onboarding now; this is the fallback
 * for anyone who answered "Not now" there: the first time a check-in is
 * saved without an answer on file, the app asks once.
 */
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { PickTile } from '@/components/checkin/PickTile'
import { Colors, Night, Rounded } from '@/constants/Colors'
import {
  CRAVING_BUCKETS,
  MOODS,
  type CravingBucket,
  type Mood,
  useLogsStore,
} from '@/store/logsStore'
import { useSettingsStore } from '@/store/settingsStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { useUserStore } from '@/store/userStore'
import { checkInForDay } from '@/utils/checkins'
import { dayIndexSince } from '@/utils/dailyLoop'
import { requestPermissions } from '@/utils/notifications'
import { syncNotifications } from '@/utils/notificationSync'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import {
  Bell,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react-native'
import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

/** Dots drawn per craving bucket: a picture of "how many", not a number. */
const CRAVING_DOTS: Record<CravingBucket, number> = { 0: 0, 1: 2, 2: 4, 3: 6 }

/** Mood as weather, so it matches the cloud. */
const MOOD_LOOK: Record<Mood, { icon: LucideIcon; color: string }> = {
  1: { icon: CloudLightning, color: Night.cloudGrey },
  2: { icon: CloudRain, color: Night.lilacStrong },
  3: { icon: Cloud, color: Night.lilac },
  4: { icon: CloudSun, color: Colors.success },
  5: { icon: Sun, color: '#FFD98A' },
}

function Dots({ count, color }: { count: number; color: string }) {
  return (
    <View style={[styles.dots, { width: count === 4 ? 20 : 34 }]}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.dot, { backgroundColor: color }]}
        />
      ))}
    </View>
  )
}

export default function CheckIn() {
  const router = useRouter()
  const existing = useLogsStore((s) => checkInForDay(s.logs, new Date()))
  const saveCheckIn = useLogsStore((s) => s.saveCheckIn)
  const onboardedAt = useUserStore((s) => s.onboardedAt)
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
    if (!existing) {
      track(ANALYTICS_EVENTS.dayClosed, { day: dayIndexSince(onboardedAt, new Date()) })
    }
    // Tonight's "close the day" reminder is no longer needed.
    void syncNotifications()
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
          <Text style={styles.askTitle}>Want a nudge to close the day?</Text>
          <Text style={styles.askText}>
            One reminder at {reminderTime} each evening, a heads-up before your usual craving time,
            and a note when you reach a new stage. Never more than two a day. Change it any time in
            Settings.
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
          title={existing ? 'Update check-in' : 'Close the day'}
          size="lg"
          onPress={save}
          disabled={cravings === null || mood === null}
        />
      }
    >
      <Text style={styles.q}>Cravings today</Text>
      <View
        style={styles.row}
        accessibilityRole="radiogroup"
      >
        {CRAVING_BUCKETS.map((b) => (
          <PickTile
            key={b.id}
            label={b.label}
            color={b.id >= 2 ? Colors.warm : Colors.success}
            selected={cravings === b.id}
            onPress={() => setCravings(b.id)}
          >
            {b.id === 0 ? (
              <Sparkles
                size={26}
                color={cravings === b.id ? Colors.success : Colors.textMuted}
                strokeWidth={2.2}
              />
            ) : (
              <Dots
                count={CRAVING_DOTS[b.id]}
                color={
                  cravings === b.id ? (b.id >= 2 ? Colors.warm : Colors.success) : Colors.textMuted
                }
              />
            )}
          </PickTile>
        ))}
      </View>

      <Text style={styles.q}>Mood</Text>
      <View
        style={styles.row}
        accessibilityRole="radiogroup"
      >
        {MOODS.map((m) => {
          const look = MOOD_LOOK[m.id]
          const Icon = look.icon
          return (
            <PickTile
              key={m.id}
              label={m.label}
              color={look.color}
              selected={mood === m.id}
              onPress={() => setMood(m.id)}
            >
              <Icon
                size={30}
                color={mood === m.id ? look.color : Colors.textMuted}
                strokeWidth={2}
              />
            </PickTile>
          )
        })}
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
  q: {
    ...Rounded,
    color: Colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 18,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', gap: 8 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  note: { color: Colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 32 },
  link: { color: Colors.warm, textDecorationLine: 'underline' },
  ask: { alignItems: 'center', paddingTop: 40, gap: 14 },
  askTitle: {
    ...Rounded,
    color: Colors.text,
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
  },
  askText: { color: Colors.textMuted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
})
