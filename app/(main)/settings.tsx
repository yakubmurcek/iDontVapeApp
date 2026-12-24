/**
 * Settings: the quit profile (date, spend, why, craving time), reminders,
 * subscription (restore, manage), privacy and legal, and reset.
 */
import { CloudPeek } from '@/components/cloud/CloudPeek'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Card } from '@/components/ui/Card'
import { Fold } from '@/components/ui/Fold'
import { Chip } from '@/components/ui/Chip'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { Colors, Radius, TABULAR, Rounded } from '@/constants/Colors'
import {
  MANAGE_SUBSCRIPTIONS_URL,
  PRIVACY_POLICY_URL,
  SUPPORT_EMAIL,
  TERMS_OF_USE_URL,
} from '@/constants/links'
import { useRestorePurchases } from '@/hooks/useRestorePurchases'
import { RISK_WINDOWS, ONBOARDING_MOTIVATION_MAX_LENGTH } from '@/store/onboardingStore'
import { usePaywallGateStore } from '@/store/paywallGateStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUserStore } from '@/store/userStore'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { resetAppData } from '@/utils/appReset'
import { withTimeOf } from '@/utils/calendar'
import { formatHourRange, parseAmount } from '@/utils/format'
import { requestPermissions } from '@/utils/notifications'
import { deviceLocale } from '@/utils/locale'
import { syncNotifications } from '@/utils/notificationSync'
import { formatMoney, MS_PER_DAY } from '@/utils/quit'
import { writeToJakub } from '@/utils/support'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Minus, Plus } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  ActionSheetIOS,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import {
  CRAVING_TRIGGERS,
  TACTICS,
  TACTIC_ACTION,
  type CravingTrigger,
  tacticChip,
} from '@/store/logsStore'
import { planPrompt } from '@/utils/plans'

const REMINDER_TIMES = ['18:00', '19:00', '20:00', '21:00', '22:00']
const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CZK', 'PLN']
const SWITCH_TRACK = { true: Colors.accent, false: 'rgba(255, 255, 255, 0.15)' }

export default function SettingsScreen() {
  const router = useRouter()
  const user = useUserStore()
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled)
  const setNotificationsEnabled = useSettingsStore((s) => s.setNotificationsEnabled)
  const reminderTime = useSettingsStore((s) => s.dailyReminderTime)
  const setReminderTime = useSettingsStore((s) => s.setDailyReminderTime)
  const analyticsConsent = useSettingsStore((s) => s.analyticsConsent)
  const setAnalyticsConsent = useSettingsStore((s) => s.setAnalyticsConsent)
  const { restore, restoring } = useRestorePurchases()
  const inFreeDays = usePaywallGateStore((s) => s.unlockedBy === 'freeWindow')

  const [spendText, setSpendText] = useState(user.weeklySpend ? String(user.weeklySpend) : '')
  // Rows open on their own: closing one above would pull the tapped row away.
  const [openRows, setOpenRows] = useState<string[]>([])
  const fold = (id: string) => ({
    open: openRows.includes(id),
    onToggle: () =>
      setOpenRows((was) => (was.includes(id) ? was.filter((r) => r !== id) : [...was, id])),
  })
  const [why, setWhy] = useState(user.motivation)

  const quitDate = user.quitDate ? new Date(user.quitDate) : new Date()
  const atToday = Date.now() - quitDate.getTime() < MS_PER_DAY

  const moveQuitDate = (deltaDays: number) => {
    user.setQuitDate(new Date(quitDate.getTime() + deltaDays * MS_PER_DAY))
    void syncNotifications()
  }

  const toggleNotifications = async (value: boolean) => {
    if (!value) {
      setNotificationsEnabled(false)
      track(ANALYTICS_EVENTS.notificationsDisabled, { source: 'settings' })
      return
    }
    let granted = false
    try {
      granted = await requestPermissions()
    } catch (err) {
      if (__DEV__) console.warn('[settings] permission request threw:', err)
    }
    useSettingsStore.getState().markNotificationsAsked()
    if (!granted) {
      Alert.alert(
        'Notifications are off',
        'Allow notifications in iOS Settings to get reminders.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      )
      return
    }
    setNotificationsEnabled(true)
    track(ANALYTICS_EVENTS.notificationsEnabled, { source: 'settings' })
  }

  const confirmReset = () => {
    Alert.alert(
      'Reset all data?',
      'This permanently clears your start date, check-ins, slips and settings on this device. It cannot be undone. Your subscription is not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetAppData()
            router.replace('/onboarding')
          },
        },
      ],
    )
  }

  const open = (url: string) => void WebBrowser.openBrowserAsync(url).catch(() => {})
  const version = Constants.expoConfig?.version ?? '1.0.0'

  return (
    <SheetScreen title="Settings">
      <CloudPeek line="Change anything here. I'll keep up." />
      <Card>
        <Fold
          title="Start date"
          value={quitDate.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
          {...fold('start')}
        >
          <View style={styles.stepper}>
            <StepButton
              label="One day earlier"
              onPress={() => moveQuitDate(-1)}
            >
              <Minus
                size={18}
                color={Colors.text}
              />
            </StepButton>
            <Text style={[styles.date, TABULAR]}>
              {quitDate.toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </Text>
            <StepButton
              label="One day later"
              onPress={() => moveQuitDate(1)}
              disabled={atToday}
            >
              <Plus
                size={18}
                color={Colors.text}
              />
            </StepButton>
          </View>
          <MonthCalendar
            // Follows the day arrows into another month.
            key={`${quitDate.getFullYear()}-${quitDate.getMonth()}`}
            value={quitDate}
            onChange={(day) => {
              user.setQuitDate(withTimeOf(day, quitDate))
              void syncNotifications()
            }}
          />
        </Fold>
        <Fold
          title="Weekly vape spend"
          value={
            user.weeklySpend
              ? formatMoney(user.weeklySpend, user.currency, deviceLocale())
              : 'Not set'
          }
          {...fold('spend')}
        >
          <View style={styles.inputRow}>
            <TextInput
              value={spendText}
              onChangeText={(text) => {
                // Saved as typed: a decimal pad has no return key, and closing
                // the sheet does not reliably end editing first.
                setSpendText(text)
                user.updateProfile({ weeklySpend: parseAmount(text) ?? 0 })
              }}
              keyboardType="decimal-pad"
              returnKeyType="done"
              placeholder="0"
              placeholderTextColor={Colors.textFaint}
              style={[styles.input, styles.inRow, styles.flex, TABULAR]}
              accessibilityLabel="Weekly spend"
            />
            <Text style={styles.code}>{user.currency}</Text>
          </View>
          <View style={[styles.chips, styles.afterInput]}>
            {(CURRENCIES.includes(user.currency) ? CURRENCIES : [user.currency, ...CURRENCIES]).map(
              (c) => (
                <Chip
                  key={c}
                  kind="radio"
                  label={c}
                  selected={user.currency === c}
                  onPress={() => user.updateProfile({ currency: c })}
                />
              ),
            )}
          </View>
        </Fold>
        <Fold
          title="Your reason"
          value={why.trim() || 'Not set'}
          {...fold('reason')}
        >
          <TextInput
            value={why}
            onChangeText={(text) => {
              setWhy(text)
              user.updateProfile({ motivation: text })
            }}
            multiline
            maxLength={ONBOARDING_MOTIVATION_MAX_LENGTH}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            placeholder="Shown first when a craving hits"
            placeholderTextColor={Colors.textFaint}
            style={[styles.input, styles.multi]}
            accessibilityLabel="Your reason"
            onEndEditing={() => void syncNotifications()}
          />
        </Fold>
        <Fold
          title="Craving time"
          value={user.riskWindow?.label ?? 'No fixed time'}
          {...fold('window')}
        >
          <View style={styles.chips}>
            {RISK_WINDOWS.map((w) => (
              <Chip
                key={w.label}
                kind="radio"
                label={w.label}
                sub={formatHourRange(w.start, w.end)}
                containerStyle={styles.half}
                selected={user.riskWindow?.label === w.label}
                onPress={() => {
                  user.updateProfile({ riskWindow: w })
                  void syncNotifications()
                }}
              />
            ))}
            <Chip
              kind="radio"
              label="No fixed time"
              sub="Any time"
              containerStyle={styles.half}
              selected={user.riskWindow === null}
              onPress={() => {
                user.updateProfile({ riskWindow: null })
                void syncNotifications()
              }}
            />
          </View>
        </Fold>
        <PlansFold {...fold('plans')} />
      </Card>

      <Card
        label="Reminders"
        style={styles.card}
      >
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Notifications</Text>
            <Text style={styles.hint}>
              Evening check-in, a heads-up before your craving time, new stages.
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={(v) => void toggleNotifications(v)}
            trackColor={SWITCH_TRACK}
            thumbColor="#fff"
            accessibilityLabel="Notifications"
          />
        </View>
        {notificationsEnabled ? (
          <>
            <Fold
              title="Check-in reminder"
              value={reminderTime}
              {...fold('reminder')}
              last
            >
              <View style={styles.chips}>
                {REMINDER_TIMES.map((t) => (
                  <Chip
                    key={t}
                    kind="radio"
                    label={t}
                    selected={reminderTime === t}
                    onPress={() => setReminderTime(t)}
                  />
                ))}
              </View>
            </Fold>
          </>
        ) : null}
      </Card>

      <Card
        label="Support"
        style={styles.card}
      >
        <LinkRow
          title="Extra help: free support and medicine"
          onPress={() => router.push('/(main)/help')}
        />
        <LinkRow
          title="Write to Jakub"
          onPress={() => void writeToJakub('settings')}
          last
        />
        <Text style={styles.hint}>
          I make this app on my own and read these myself, but I can&apos;t always answer fast. For
          support right now, use Extra help.
        </Text>
        {/* Mail without an account opens its own setup, so the address is here too. */}
        <Text
          selectable
          style={styles.hint}
        >
          {SUPPORT_EMAIL}
        </Text>
      </Card>

      <Card
        label="Subscription"
        style={styles.card}
      >
        {/* The price is never a surprise on day 4, and App Review can reach it
            without waiting out the free days (Guideline 3.1.2). */}
        {inFreeDays ? (
          <LinkRow
            title="See plans"
            onPress={() => router.push('/(main)/plans')}
          />
        ) : null}
        <LinkRow
          title={restoring ? 'Restoring…' : 'Restore Purchases'}
          onPress={() => void restore()}
        />
        <LinkRow
          title="Manage subscription"
          onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTIONS_URL).catch(() => {})}
          last
        />
      </Card>

      <Card
        label="Privacy"
        style={styles.card}
      >
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Anonymous analytics and crash reports</Text>
            <Text style={styles.hint}>
              Which screens get used and when the app crashes. Never your notes or your why.
            </Text>
          </View>
          <Switch
            value={analyticsConsent === 'granted'}
            onValueChange={(v) => setAnalyticsConsent(v ? 'granted' : 'denied')}
            trackColor={SWITCH_TRACK}
            thumbColor="#fff"
            accessibilityLabel="Anonymous analytics and crash reports"
          />
        </View>
        <LinkRow
          title="Privacy Policy"
          onPress={() => open(PRIVACY_POLICY_URL)}
        />
        <LinkRow
          title="Terms of Use"
          onPress={() => open(TERMS_OF_USE_URL)}
          last
        />
      </Card>

      <Text style={styles.disclaimer}>
        General wellness information, not medical advice. If you have symptoms that worry you, talk
        to a doctor.
      </Text>

      <Pressable
        onPress={confirmReset}
        style={styles.reset}
        accessibilityRole="button"
      >
        <Text style={styles.resetText}>Reset all data</Text>
      </Pressable>

      <Text style={styles.version}>I Don&apos;t Vape · v{version}</Text>
    </SheetScreen>
  )
}

function StepButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.stepButton, disabled && styles.disabled]}
    >
      {children}
    </Pressable>
  )
}

/**
 * If-then plans (utils/plans.ts): one row per trigger they picked, tap to
 * change the action. Triggers without a plan show "Add a plan".
 */
function PlansFold({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const triggers = useUserStore((s) => s.triggers)
  const plans = useUserStore((s) => s.plans)
  const setPlan = useUserStore((s) => s.setPlan)
  const rows = CRAVING_TRIGGERS.map((t) => t.id).filter(
    (id) => id !== 'other' && (triggers.includes(id) || plans[id] !== undefined),
  )
  if (rows.length === 0) return null

  const pick = (trigger: CravingTrigger) => {
    // "No plan" only when there is one to clear.
    const hasPlan = plans[trigger] !== undefined
    const options = [...TACTICS.map(tacticChip), ...(hasPlan ? ['No plan'] : []), 'Cancel']
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: planPrompt(trigger),
        options,
        cancelButtonIndex: options.length - 1,
        destructiveButtonIndex: hasPlan ? options.length - 2 : undefined,
      },
      (i) => {
        if (i < TACTICS.length) setPlan(trigger, TACTICS[i])
        else if (hasPlan && i === TACTICS.length) setPlan(trigger, null)
      },
    )
  }

  return (
    <Fold
      title="Your plans"
      value={`${rows.filter((id) => plans[id]).length} of ${rows.length} set`}
      open={open}
      onToggle={onToggle}
      last
    >
      {rows.map((id, i) => {
        const tactic = plans[id]
        return (
          <Pressable
            key={id}
            onPress={() => pick(id)}
            accessibilityRole="button"
            accessibilityHint="Change what you'll do"
            style={({ pressed }) => [
              styles.linkRow,
              i < rows.length - 1 && styles.rowBorder,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={styles.rowTitle}>{planPrompt(id).replace('…', '')}</Text>
            <Text style={[styles.hint, tactic ? styles.planSet : undefined]}>
              {tactic ? TACTIC_ACTION[tactic] : 'Add a plan'}
            </Text>
          </Pressable>
        )
      })}
    </Fold>
  )
}

function LinkRow({ title, onPress, last }: { title: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.linkRow,
        !last && styles.rowBorder,
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginTop: 16 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  date: { ...Rounded, color: Colors.text, fontSize: 18, fontWeight: '800' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.md,
    paddingRight: 14,
  },
  input: {
    color: Colors.text,
    fontSize: 16,
    backgroundColor: Colors.surfaceRaised,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  /** Inside inputRow, which already draws the field's background. */
  inRow: { backgroundColor: 'transparent' },
  multi: { minHeight: 72, textAlignVertical: 'top' },
  code: { color: Colors.textMuted, fontSize: 15, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  afterInput: { marginTop: 12 },
  /** Two per row; flexGrow lets the pair fill the card exactly. */
  half: { flexBasis: '40%', flexGrow: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { color: Colors.text, fontSize: 16, fontWeight: '500' },
  hint: { color: Colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 3 },
  linkRow: { paddingVertical: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  linkText: { color: Colors.text, fontSize: 16 },
  planSet: { color: Colors.success, fontSize: 15, fontWeight: '700' },
  disclaimer: { color: Colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 20 },
  reset: { alignSelf: 'flex-start', paddingVertical: 14, marginTop: 8 },
  resetText: { color: Colors.danger, fontSize: 16, fontWeight: '500' },
  version: { color: Colors.textFaint, fontSize: 12, marginTop: 12 },
})
