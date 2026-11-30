/**
 * Logging a slip, without shame: the current run restarts, the total
 * vape-free days and the money saved stay. Optional trigger and a one line
 * note, so the pattern shows up in Progress.
 */
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Colors, Radius, Rounded, TABULAR } from '@/constants/Colors'
import { useQuit } from '@/hooks/useQuit'
import { CRAVING_TRIGGERS, type CravingTrigger } from '@/store/logsStore'
import { useUserStore } from '@/store/userStore'
import { deviceLocale } from '@/utils/locale'
import { syncNotifications } from '@/utils/notificationSync'
import { MS_PER_DAY, computeQuitStats, formatMoney, moneySaved } from '@/utils/quit'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

export default function Slip() {
  const router = useRouter()
  const quit = useQuit()
  const recordSlip = useUserStore((s) => s.recordSlip)
  const userTriggers = useUserStore((s) => s.triggers)
  const quitDate = useUserStore((s) => s.quitDate)
  const [trigger, setTrigger] = useState<CravingTrigger | null>(null)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  // What the totals will be once this slip is saved: the part of today before
  // the slip stops counting, so show the after numbers, not the current ones.
  const after = computeQuitStats({
    quitDate,
    slipDates: [...quit.slipDates, quit.now.toISOString()],
    now: quit.now,
  })
  const totalDays = Math.floor(after.totalVapeFreeMs / MS_PER_DAY)
  const savedAfter = moneySaved(quit.weeklySpend, after.totalVapeFreeMs)
  const options = [
    ...CRAVING_TRIGGERS.filter((t) => userTriggers.includes(t.id)),
    ...CRAVING_TRIGGERS.filter((t) => !userTriggers.includes(t.id)),
  ]
  const close = () => router.replace('/(main)')

  const save = () => {
    recordSlip({ trigger: trigger ?? undefined, note })
    void syncNotifications()
    setSaved(true)
  }

  if (saved) {
    return (
      <SheetScreen
        title="Logged"
        onClose={close}
        footer={
          <Button
            title="Start again"
            size="lg"
            onPress={close}
          />
        }
      >
        <View style={styles.done}>
          <Text style={styles.doneTitle}>Your new run starts now.</Text>
          <Text style={styles.doneText}>
            Everything before it still counts. The next time a craving hits, tap &quot;I&apos;m
            craving&quot; first.
          </Text>
        </View>
      </SheetScreen>
    )
  }

  return (
    <SheetScreen
      title="It happens"
      footer={
        <>
          <Button
            title="Log the slip"
            size="lg"
            variant="warm"
            onPress={save}
          />
          <Button
            title="I didn't vape"
            variant="ghost"
            onPress={() => router.back()}
          />
        </>
      }
    >
      <Text style={styles.lead}>
        A slip doesn&apos;t erase what you did. Here is what stays and what restarts.
      </Text>

      <View style={styles.compare}>
        <View style={[styles.box, styles.keep]}>
          <Text style={styles.boxLabel}>Stays</Text>
          <Text style={[styles.boxValue, TABULAR]}>
            {totalDays} {totalDays === 1 ? 'day' : 'days'}
          </Text>
          <Text style={styles.boxSub}>vape-free in total</Text>
          {quit.weeklySpend > 0 ? (
            <>
              <Text style={[styles.boxValue, styles.gap, TABULAR]}>
                {formatMoney(savedAfter, quit.currency, deviceLocale())}
              </Text>
              <Text style={styles.boxSub}>not spent</Text>
            </>
          ) : null}
        </View>
        <View style={[styles.box, styles.restart]}>
          <Text style={[styles.boxLabel, { color: Colors.warm }]}>Restarts</Text>
          <Text style={[styles.boxValue, TABULAR]}>Current run</Text>
          <Text style={styles.boxSub}>back to day 1</Text>
        </View>
      </View>

      <Text style={styles.q}>What set it off?</Text>
      <View style={styles.row}>
        {options.map((t) => (
          <Chip
            key={t.id}
            kind="radio"
            label={t.label}
            selected={trigger === t.id}
            onPress={() => setTrigger(trigger === t.id ? null : t.id)}
          />
        ))}
      </View>

      <Card
        label="One line for future you (optional)"
        style={styles.card}
      >
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="e.g. Friday drinks, someone offered"
          placeholderTextColor={Colors.textFaint}
          maxLength={140}
          returnKeyType="done"
          style={styles.input}
          accessibilityLabel="Note about the slip"
        />
      </Card>
    </SheetScreen>
  )
}

const styles = StyleSheet.create({
  lead: { color: Colors.textMuted, fontSize: 16, lineHeight: 23 },
  compare: { flexDirection: 'row', gap: 12, marginTop: 20 },
  box: { flex: 1, borderRadius: Radius.lg, padding: 16, borderWidth: 1 },
  keep: { backgroundColor: 'rgba(142, 240, 200, 0.12)', borderColor: 'rgba(142, 240, 200, 0.35)' },
  restart: { backgroundColor: Colors.warmDim, borderColor: 'rgba(255, 201, 168, 0.35)' },
  boxLabel: {
    color: Colors.success,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  boxValue: { ...Rounded, color: Colors.text, fontSize: 21, fontWeight: '900' },
  boxSub: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  gap: { marginTop: 12 },
  q: {
    ...Rounded,
    color: Colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 28,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { marginTop: 24 },
  input: { color: Colors.text, fontSize: 16, paddingVertical: 4 },
  done: { paddingTop: 40, gap: 12 },
  doneTitle: { ...Rounded, color: Colors.text, fontSize: 24, fontWeight: '900' },
  doneText: { color: Colors.textMuted, fontSize: 16, lineHeight: 23 },
})
