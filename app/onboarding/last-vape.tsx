import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { useOnboardingStore } from '@/store/onboardingStore'
import { calendarDaysAgo } from '@/utils/calendar'
import { daysBefore } from '@/utils/checkins'
import { useRouter } from 'expo-router'
import React, { useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Colors } from '@/constants/Colors'

const OPTIONS: { days: number; label: string }[] = [
  { days: 0, label: 'Just now' },
  { days: 1, label: 'Yesterday' },
  { days: 2, label: '2 days ago' },
  { days: 3, label: '3 days ago' },
  { days: 7, label: 'A week ago' },
  { days: 14, label: '2 weeks ago' },
  { days: 30, label: 'A month ago' },
]

const DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const

export default function LastVape() {
  const router = useRouter()
  const days = useOnboardingStore((s) => s.lastVapeDaysAgo)
  const setDays = useOnboardingStore((s) => s.setLastVapeDaysAgo)
  const [picking, setPicking] = useState(false)
  const custom = !OPTIONS.some((o) => o.days === days)
  const pickedDay = daysBefore(new Date(), days)
  const cloud = useRef<CloudBuddyHandle>(null)

  return (
    <StepScreen
      step="last-vape"
      title="When did you last vape?"
      subtitle="Your vape-free clock starts from here. Already a few days in? Pick that, those days count."
      onContinue={() => router.push('/onboarding/spend')}
      cloudRef={cloud}
    >
      <View style={styles.grid}>
        {OPTIONS.map((opt) => (
          <Chip
            key={opt.days}
            kind="radio"
            label={opt.label}
            selected={days === opt.days}
            onPress={() => {
              setDays(opt.days)
              setPicking(false)
              cloud.current?.nod('happy')
            }}
          />
        ))}
        <Chip
          kind="radio"
          label={custom ? pickedDay.toLocaleDateString(undefined, DATE) : 'Another day'}
          selected={custom}
          onPress={() => setPicking((open) => !open)}
        />
      </View>
      {picking ? (
        <MonthCalendar
          value={custom ? pickedDay : null}
          onChange={(day) => {
            setDays(calendarDaysAgo(day, new Date()))
            setPicking(false)
            cloud.current?.nod('happy')
          }}
        />
      ) : null}
      <Text style={styles.hint}>You can change this later in Settings.</Text>
    </StepScreen>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  hint: { color: Colors.textFaint, fontSize: 14, marginTop: 20 },
})
