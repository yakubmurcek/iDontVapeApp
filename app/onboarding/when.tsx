import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { useOnboardingHandoffStore } from '@/store/onboardingHandoffStore'
import { RISK_WINDOWS, useOnboardingStore } from '@/store/onboardingStore'
import { useUserStore } from '@/store/userStore'
import { formatHourRange } from '@/utils/format'
import { MS_PER_DAY } from '@/utils/quit'
import { deviceCurrency } from '@/utils/locale'
import { useRouter } from 'expo-router'
import React from 'react'
import { StyleSheet, View } from 'react-native'
import { syncFreeWindowAnchor } from '@/utils/freeWindowAnchor'
import { Colors } from '@/constants/Colors'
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
  return (
    <Icon
      size={20}
      color={on ? Colors.accent : Colors.textMuted}
      strokeWidth={2.2}
    />
  )
}

export default function When() {
  const router = useRouter()
  const riskWindow = useOnboardingStore((s) => s.riskWindow)
  const setRiskWindow = useOnboardingStore((s) => s.setRiskWindow)

  const finish = () => {
    const draft = useOnboardingStore.getState()
    useUserStore.getState().completeOnboarding({
      lastVapeAt: new Date(Date.now() - draft.lastVapeDaysAgo * MS_PER_DAY),
      weeklySpend: draft.weeklySpend ?? 0,
      currency: draft.currency ?? deviceCurrency(),
      motivation: draft.motivation,
      triggers: draft.triggers,
      riskWindow: draft.riskWindow,
    })
    // Writes a first start to the Keychain, so a reinstall cannot restart it.
    void syncFreeWindowAnchor()
    useOnboardingHandoffStore.getState().markJustCompletedOnboarding()
    draft.reset()
    router.replace('/(main)')
  }

  return (
    <StepScreen
      step="when"
      title="When do cravings usually hit?"
      subtitle="If you turn on reminders, you'll get a heads-up 30 minutes before."
      continueLabel="Start my quit"
      onContinue={finish}
    >
      <View style={styles.list}>
        {RISK_WINDOWS.map((w) => (
          <Chip
            key={w.label}
            kind="radio"
            label={`${w.label}  ·  ${formatHourRange(w.start, w.end)}`}
            selected={riskWindow?.label === w.label}
            onPress={() => setRiskWindow(w)}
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
          onPress={() => setRiskWindow(null)}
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
