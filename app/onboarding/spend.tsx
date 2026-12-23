import type { CloudBuddyHandle } from '@/components/cloud/CloudBuddy'
import { StepScreen } from '@/components/onboarding/StepScreen'
import { Chip } from '@/components/ui/Chip'
import { Colors, Radius, Rounded, TABULAR } from '@/constants/Colors'
import { useOnboardingStore } from '@/store/onboardingStore'
import { parseAmount } from '@/utils/format'
import { deviceCurrency } from '@/utils/locale'
import { useRouter } from 'expo-router'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'

const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CZK', 'PLN']

export default function Spend() {
  const router = useRouter()
  const storedSpend = useOnboardingStore((s) => s.weeklySpend)
  const storedCurrency = useOnboardingStore((s) => s.currency)
  const setWeeklySpend = useOnboardingStore((s) => s.setWeeklySpend)
  const setCurrency = useOnboardingStore((s) => s.setCurrency)

  const currency = storedCurrency ?? deviceCurrency()
  const [text, setText] = useState(storedSpend ? String(storedSpend) : '')
  const amount = parseAmount(text)
  const cloud = useRef<CloudBuddyHandle>(null)
  // A nod once an amount is there, not on every digit.
  const hasAmount = amount !== null
  const hadAmount = useRef(hasAmount)
  useEffect(() => {
    if (hasAmount && !hadAmount.current) cloud.current?.nod('happy')
    hadAmount.current = hasAmount
  }, [hasAmount])

  useEffect(() => {
    if (!storedCurrency) setCurrency(currency)
  }, [storedCurrency, currency, setCurrency])

  const currencies = useMemo(
    () =>
      COMMON_CURRENCIES.includes(currency) ? COMMON_CURRENCIES : [currency, ...COMMON_CURRENCIES],
    [currency],
  )

  const next = () => router.push('/onboarding/why')

  return (
    <StepScreen
      step="spend"
      title="How much do you spend on vapes a week?"
      subtitle="Pods, disposables, liquid. A rough number is fine; it's how we count your money saved."
      continueDisabled={amount === null}
      onContinue={() => {
        setWeeklySpend(amount)
        next()
      }}
      onSkip={() => {
        setWeeklySpend(0)
        next()
      }}
      cloudRef={cloud}
    >
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="0"
          placeholderTextColor={Colors.textFaint}
          keyboardType="decimal-pad"
          returnKeyType="done"
          maxLength={7}
          style={[styles.input, TABULAR]}
          accessibilityLabel={`Weekly spend in ${currency}`}
          autoFocus
        />
        <Text style={styles.code}>{currency}</Text>
      </View>
      <Text style={styles.per}>per week</Text>

      <View style={styles.currencies}>
        {currencies.map((code) => (
          <Chip
            key={code}
            kind="radio"
            label={code}
            selected={code === currency}
            onPress={() => {
              setCurrency(code)
              cloud.current?.nod()
            }}
          />
        ))}
      </View>
    </StepScreen>
  )
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    paddingHorizontal: 20,
  },
  input: {
    ...Rounded,
    flex: 1,
    color: Colors.text,
    fontSize: 40,
    fontWeight: '800',
    paddingVertical: 16,
  },
  code: { color: Colors.textMuted, fontSize: 20, fontWeight: '600' },
  per: { color: Colors.textFaint, fontSize: 14, marginTop: 8, marginLeft: 4 },
  currencies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
})
