/**
 * Daily check-in: how many cravings, what mood. Ten seconds. Saving it closes
 * the day (the end of the daily loop on Today, which adds a star to the sky).
 *
 * The cloud sits on top and answers each pick: it beams at a craving-free
 * day, nods gently at a rough one, and when the day is closed it yawns and
 * falls asleep before the sheet closes (skipped with Reduce Motion).
 *
 * The reminder ask lives at the end of onboarding now; this is the fallback
 * for anyone who answered "Not now" there: the first time a check-in is
 * saved without an answer on file, the app asks once.
 */
import { CloudBuddy, type CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import type { CloudMood } from '@/components/cloud/faceShapes'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { PickTile } from '@/components/checkin/PickTile'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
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
import { checkInDay, dayIndexSince } from '@/utils/dailyLoop'
import { formatTime } from '@/utils/format'
import { requestPermissions } from '@/utils/notifications'
import { syncNotifications } from '@/utils/notificationSync'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import {
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated'

/** Dots drawn per craving bucket: a picture of "how many", not a number. */
const CRAVING_DOTS: Record<CravingBucket, number> = { 0: 0, 1: 2, 2: 4, 3: 6 }

/** Mood as weather, so it matches the cloud. */
type LookColor = 'cloudGrey' | 'accent' | 'success' | 'warm'
const MOOD_LOOK: Record<Mood, { icon: LucideIcon; color: LookColor }> = {
  1: { icon: CloudLightning, color: 'cloudGrey' },
  2: { icon: CloudRain, color: 'accent' },
  3: { icon: Cloud, color: 'accent' },
  4: { icon: CloudSun, color: 'success' },
  5: { icon: Sun, color: 'warm' },
}

/** How the cloud answers a pick: its face, one line, and how it moves. */
interface Reaction {
  face: CloudMood
  line: string
  move: 'cheer' | 'wiggle' | 'nod'
}

const CRAVING_REACTION: Record<CravingBucket, Reaction> = {
  0: { face: 'proud', line: 'None at all. Look at you.', move: 'cheer' },
  1: { face: 'happy', line: 'A couple, and you got through them.', move: 'wiggle' },
  2: { face: 'soft', line: "That's a lot to sit through.", move: 'nod' },
  3: { face: 'soft', line: "A hard one. You're still here.", move: 'nod' },
}

const MOOD_REACTION: Record<Mood, Reaction> = {
  1: { face: 'soft', line: 'Rough days count too.', move: 'nod' },
  2: { face: 'soft', line: 'Low is allowed. Tomorrow is new.', move: 'nod' },
  3: { face: 'calm', line: 'Okay is a good day.', move: 'nod' },
  4: { face: 'happy', line: 'Love that.', move: 'wiggle' },
  5: { face: 'excited', line: 'Yes! A great day.', move: 'cheer' },
}

/** How long the cloud gets to yawn and nod off before the sheet closes. */
const SLEEP_MS = 1500

function Dots({ count, color }: { count: number; color: string }) {
  const styles = useStyles(makeStyles)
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
  const colors = useColors()
  const styles = useStyles(makeStyles)
  const router = useRouter()
  const saveCheckIn = useLogsStore((s) => s.saveCheckIn)
  const onboardedAt = useUserStore((s) => s.onboardedAt)
  // Fixed when the sheet opens, so midnight cannot change which day is being closed.
  const [day] = useState(() => checkInDay(new Date(), onboardedAt))
  const existing = useLogsStore((s) => checkInForDay(s.logs, day))
  const [cravings, setCravings] = useState<CravingBucket | null>(existing?.cravings ?? null)
  const [mood, setMood] = useState<Mood | null>(existing?.mood ?? null)
  const [askReminder, setAskReminder] = useState(false)
  const [enabling, setEnabling] = useState(false)
  const reminderTime = useSettingsStore((s) => s.dailyReminderTime)
  const reduceMotion = useReducedMotion()
  const cloud = useRef<CloudBuddyHandle>(null)
  const [reaction, setReaction] = useState<Reaction | null>(
    existing?.mood ? MOOD_REACTION[existing.mood] : null,
  )
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (closeTimer.current && clearTimeout(closeTimer.current)), [])

  // Once: the header close, the delayed close and the reminder ask can race.
  const finished = useRef(false)
  const done = () => {
    if (finished.current) return
    finished.current = true
    if (closeTimer.current) clearTimeout(closeTimer.current)
    if (router.canGoBack()) router.back()
    else router.replace('/(main)')
  }

  const react = (r: Reaction) => {
    setReaction(r)
    cloud.current?.[r.move](r.face)
  }

  const save = () => {
    if (cravings === null || mood === null || closing) return
    saveCheckIn(cravings, mood, day)
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    // Only that a check-in happened: the answers stay on the device (privacy policy, section 1).
    track(ANALYTICS_EVENTS.checkInLogged, { edited: Boolean(existing) })
    if (!existing) {
      track(ANALYTICS_EVENTS.dayClosed, { day: dayIndexSince(onboardedAt, day) })
    }
    // Tonight's "close the day" reminder is no longer needed.
    void syncNotifications()
    if (!useSettingsStore.getState().notificationsAsked) {
      setAskReminder(true)
      return
    }
    if (reduceMotion) {
      done()
      return
    }
    // Put the day to bed: the cloud yawns and nods off, then the sheet closes.
    setClosing(true)
    cloud.current?.sleep()
    closeTimer.current = setTimeout(done, SLEEP_MS)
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
          <AskCloud />
          <Text style={styles.askTitle}>Want a nudge to close the day?</Text>
          <Text style={styles.askText}>
            One reminder around {formatTime(reminderTime)} each evening, a heads-up before your
            usual craving time, and a note when you reach a new stage. Never more than two a day.
            Change it any time in Settings.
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
          disabled={cravings === null || mood === null || closing}
        />
      }
    >
      <View style={styles.cloud}>
        <CloudBuddy
          ref={cloud}
          size={150}
          mood={reaction?.face ?? 'calm'}
        />
        <Animated.Text
          key={closing ? 'night' : (reaction?.line ?? 'hi')}
          entering={FadeIn.duration(260)}
          style={styles.say}
          accessibilityLiveRegion="polite"
        >
          {closing
            ? nightLine(new Date())
            : (reaction?.line ??
              (existing ? 'Change anything you like.' : "Two taps and I'll put today to bed."))}
        </Animated.Text>
      </View>

      <Text style={styles.q}>Cravings today</Text>
      <View
        style={styles.row}
        accessibilityRole="radiogroup"
      >
        {CRAVING_BUCKETS.map((b) => (
          <PickTile
            key={b.id}
            label={b.label}
            color={b.id >= 2 ? colors.warm : colors.success}
            selected={cravings === b.id}
            onPress={() => {
              if (closing) return
              setCravings(b.id)
              react(CRAVING_REACTION[b.id])
            }}
          >
            {b.id === 0 ? (
              <Sparkles
                size={26}
                color={cravings === b.id ? colors.success : colors.textMuted}
                strokeWidth={2.2}
              />
            ) : (
              <Dots
                count={CRAVING_DOTS[b.id]}
                color={
                  cravings === b.id ? (b.id >= 2 ? colors.warm : colors.success) : colors.textMuted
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
              color={colors[look.color]}
              selected={mood === m.id}
              onPress={() => {
                if (closing) return
                setMood(m.id)
                react(MOOD_REACTION[m.id])
              }}
            >
              <Icon
                size={30}
                color={mood === m.id ? colors[look.color] : colors.textMuted}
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
        .{'\n'}Your total days and money saved stay.
      </Text>
    </SheetScreen>
  )
}

/** What the cloud says as it falls asleep. */
function nightLine(now: Date): string {
  const h = now.getHours()
  return h >= 18 || h < 5 ? 'Good night. See you tomorrow.' : 'Day closed. Nice work.'
}

/** The reminder ask: the cloud says hello with a wiggle. */
function AskCloud() {
  const cloud = useRef<CloudBuddyHandle>(null)
  useEffect(() => {
    const t = setTimeout(() => cloud.current?.wiggle('happy'), 300)
    return () => clearTimeout(t)
  }, [])
  return (
    <CloudBuddy
      ref={cloud}
      size={160}
      mood="calm"
    />
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    cloud: { alignItems: 'center', marginTop: 4 },
    say: {
      ...Rounded,
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: 10,
    },
    q: {
      ...Rounded,
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
      marginTop: 18,
      marginBottom: 12,
    },
    row: { flexDirection: 'row', gap: 8 },
    dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center' },
    dot: { width: 8, height: 8, borderRadius: 4 },
    note: { color: colors.textFaint, fontSize: 14, lineHeight: 20, marginTop: 32 },
    link: { color: colors.warm, textDecorationLine: 'underline' },
    ask: { alignItems: 'center', paddingTop: 40, gap: 14 },
    askTitle: {
      ...Rounded,
      color: colors.text,
      fontSize: 24,
      fontWeight: '900',
      textAlign: 'center',
    },
    askText: { color: colors.textMuted, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  })
