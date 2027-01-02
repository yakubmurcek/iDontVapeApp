import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { RISK_WINDOWS, type RiskWindow, useOnboardingStore } from '@/store/onboardingStore'
import { formatHourRange } from '@/utils/format'
import { useRouter } from 'expo-router'
import React, { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { useColors } from '@/hooks/useColors'
import {
  Moon,
  Shuffle,
  Sun,
  SunMedium,
  Sunrise,
  Sunset,
  type LucideIcon,
} from 'lucide-react-native'

/** A sky picture per time of day, by the window's label. */
const WINDOW_ICON: Record<string, LucideIcon> = {
  Morning: Sunrise,
  Midday: Sun,
  Afternoon: SunMedium,
  Evening: Sunset,
  'Late-night': Moon,
}

function WindowIcon({ icon: Icon, on }: { icon: LucideIcon; on: boolean }) {
  const colors = useColors()
  return (
    <Icon
      size={20}
      color={on ? colors.accent : colors.textMuted}
      strokeWidth={2.2}
    />
  )
}

export default function When() {
  const router = useRouter()
  const riskWindow = useOnboardingStore((s) => s.riskWindow)
  const setRiskWindow = useOnboardingStore((s) => s.setRiskWindow)
  const cloud = useRef<CloudBuddyHandle>(null)
  const pick = (w: RiskWindow | null) => {
    setRiskWindow(w)
    cloud.current?.nod('happy')
  }

  return (
    <StepScreen
      step="when"
      title="When do cravings usually hit?"
      subtitle="If you turn on reminders, you'll get a heads-up around that time."
      onContinue={() => router.navigate('/onboarding/commit')}
      cloudRef={cloud}
    >
      <View style={styles.list}>
        {RISK_WINDOWS.map((w) => (
          <Chip
            key={w.label}
            kind="radio"
            label={`${w.label}  ·  ${formatHourRange(w.start, w.end)}`}
            selected={riskWindow?.label === w.label}
            onPress={() => pick(w)}
            style={styles.item}
            icon={
              <WindowIcon
                icon={WINDOW_ICON[w.label] ?? Sun}
                on={riskWindow?.label === w.label}
              />
            }
          />
        ))}
        <Chip
          kind="radio"
          label="No fixed time"
          selected={riskWindow === null}
          onPress={() => pick(null)}
          style={styles.item}
          icon={
            <WindowIcon
              icon={Shuffle}
              on={riskWindow === null}
            />
          }
        />
      </View>
    </StepScreen>
  )
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { alignItems: 'flex-start', minHeight: 54, borderRadius: 16 },
})
