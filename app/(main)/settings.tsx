/**
 * Settings: the quit profile (date, spend, why, craving time), reminders,
 * subscription (restore, manage), privacy and legal, and reset.
 */
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { CalendarPage, Coins, DayDial, PlanPair } from '@/components/settings/pictures'
import { SettingRow, SettingTile } from '@/components/settings/SettingTile'
import { PressableScale } from '@/components/ui/PressableScale'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { Card } from '@/components/ui/Card'
import { Fold } from '@/components/ui/Fold'
import { Chip } from '@/components/ui/Chip'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { Radius, TABULAR, Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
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
import { calendarDaysBetween, withTimeOf } from '@/utils/calendar'
import { formatHourRange, parseAmount } from '@/utils/format'
import { requestPermissions } from '@/utils/notifications'
import { deviceLocale } from '@/utils/locale'
import { syncNotifications } from '@/utils/notificationSync'
import { formatMoney, localDateKey } from '@/utils/quit'
import { writeToJakub } from '@/utils/support'
import Constants from 'expo-constants'
import { useRouter } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { ChevronRight, Minus, Plus } from 'lucide-react-native'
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

export default function SettingsScreen() {
  const colors = useColors()
  const styles = useStyles(makeStyles)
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
  const [reasonOpen, setReasonOpen] = useState(false)
  const [reminderOpen, setReminderOpen] = useState(false)
  // One open per row of tiles, so a tap never pulls the tapped tile away.
  const [topOpen, setTopOpen] = useState<'start' | 'spend' | null>(null)
  const [lowOpen, setLowOpen] = useState<'window' | 'plans' | null>(null)
  const topTile = (id: 'start' | 'spend') => ({
    open: topOpen === id,
    onPress: () => setTopOpen((was) => (was === id ? null : id)),
  })
  const lowTile = (id: 'window' | 'plans') => ({
    open: lowOpen === id,
    onPress: () => setLowOpen((was) => (was === id ? null : id)),
  })
  // Every trigger they picked, and any that already has a plan.
  const planIds = CRAVING_TRIGGERS.map((t) => t.id).filter(
    (id) => id !== 'other' && (user.triggers.includes(id) || user.plans[id] !== undefined),
  )
  const planned = planIds.find((id) => user.plans[id])
  const [why, setWhy] = useState(user.motivation)

  const quitDate = user.quitDate ? new Date(user.quitDate) : new Date()
  // By the calendar, like the picture: a quit last night was yesterday, not "0 days".
  const daysIn = Math.max(0, calendarDaysBetween(quitDate, new Date()))
  const started = daysIn === 0 ? 'Today' : daysIn === 1 ? 'Yesterday' : `${daysIn} days`
  // By the calendar: someone who quit last night can still move the start to today.
  const atToday = localDateKey(quitDate) >= localDateKey(new Date())

  const moveQuitDate = (deltaDays: number) => {
    user.moveQuitDate(deltaDays)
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
            try {
              await resetAppData()
            } catch {
              Alert.alert(
                "Couldn't delete everything",
                'Some of your data is still on this phone. Try again.',
              )
              return
            }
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
      {/* Why they are doing this comes first, as the cloud's words. */}
      <View style={styles.hero}>
        <CloudBuddy
          size={140}
          mood="calm"
        />
        {/* While editing, the field takes the quote's place. */}
        {reasonOpen ? (
          <View style={styles.reasonField}>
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
              placeholderTextColor={colors.textFaint}
              style={[styles.input, styles.multi]}
              accessibilityLabel="Your reason"
              onEndEditing={() => void syncNotifications()}
            />
          </View>
        ) : null}
        <PressableScale
          onPress={() => setReasonOpen((open) => !open)}
          haptic="selection"
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel={
            reasonOpen ? 'Done' : why.trim() ? `Your reason: ${why.trim()}` : 'Add your reason'
          }
          accessibilityHint={reasonOpen ? 'Closes the field' : 'Shows a field to change it'}
          accessibilityState={{ expanded: reasonOpen }}
          style={styles.reason}
        >
          {reasonOpen ? null : (
            <Text
              style={[styles.quote, why.length > 120 && styles.quoteLong]}
              lineBreakStrategyIOS="push-out"
            >
              {why.trim() ? `“${why.trim()}”` : 'What are you quitting for?'}
            </Text>
          )}
          <Text style={[styles.reasonLabel, reasonOpen && styles.done]}>
            {reasonOpen ? 'Done' : why.trim() ? 'Your reason' : 'Add your reason'}
          </Text>
        </PressableScale>
      </View>

      <SettingRow
        controls={
          topOpen === 'start' ? (
            <>
              <View style={styles.stepper}>
                <StepButton
                  label="One day earlier"
                  onPress={() => moveQuitDate(-1)}
                >
                  <Minus
                    size={18}
                    color={colors.text}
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
                    color={colors.text}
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
            </>
          ) : topOpen === 'spend' ? (
            <>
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
                  placeholderTextColor={colors.textFaint}
                  style={[styles.input, styles.inRow, styles.flex, TABULAR]}
                  accessibilityLabel="Weekly spend"
                />
                <Text style={styles.code}>{user.currency}</Text>
              </View>
              <View style={[styles.chips, styles.afterInput]}>
                {(CURRENCIES.includes(user.currency)
                  ? CURRENCIES
                  : [user.currency, ...CURRENCIES]
                ).map((c) => (
                  <Chip
                    key={c}
                    kind="radio"
                    label={c}
                    selected={user.currency === c}
                    onPress={() => user.updateProfile({ currency: c })}
                  />
                ))}
              </View>
            </>
          ) : null
        }
      >
        <SettingTile
          picture={<CalendarPage date={quitDate} />}
          label="Since you started"
          value={started}
          spoken={`${started}, ${quitDate.toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}`}
          {...topTile('start')}
        />
        <SettingTile
          picture={
            <Coins
              currency={user.currency}
              locale={deviceLocale()}
            />
          }
          label="A week on vapes"
          value={
            user.weeklySpend
              ? formatMoney(user.weeklySpend, user.currency, deviceLocale())
              : 'Not set'
          }
          {...topTile('spend')}
        />
      </SettingRow>
      <SettingRow
        controls={
          lowOpen === 'window' ? (
            <>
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
            </>
          ) : lowOpen === 'plans' && planIds.length > 0 ? (
            <PlanRows ids={planIds} />
          ) : null
        }
      >
        <SettingTile
          picture={
            <DayDial
              start={user.riskWindow?.start}
              end={user.riskWindow?.end}
            />
          }
          label="Cravings hit"
          value={user.riskWindow?.label ?? 'Any time'}
          {...lowTile('window')}
        />
        {planIds.length > 0 ? (
          <SettingTile
            picture={
              <PlanPair
                trigger={planned ?? planIds[0]}
                tactic={planned ? user.plans[planned] : undefined}
              />
            }
            label={planIds.length === 1 ? 'Your plan' : 'Your plans'}
            value={`${planIds.filter((id) => user.plans[id]).length} of ${planIds.length} set`}
            {...lowTile('plans')}
          />
        ) : null}
      </SettingRow>

      <Card
        label="Reminders"
        style={[styles.card, styles.cardOfRows]}
      >
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>Notifications</Text>
            <Text style={styles.hint}>Check-ins, craving times, new stages</Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={(v) => void toggleNotifications(v)}
            trackColor={{ true: colors.accent, false: colors.track }}
            thumbColor="#fff"
            accessibilityLabel="Notifications"
          />
        </View>
        {notificationsEnabled ? (
          <>
            <Fold
              title="Check-in reminder"
              value={reminderTime}
              open={reminderOpen}
              onToggle={() => setReminderOpen((open) => !open)}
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
            <Text style={styles.rowTitle}>Anonymous analytics</Text>
            <Text style={styles.hint}>
              Which screens get used and when the app crashes. Never your notes or your why.
            </Text>
          </View>
          <Switch
            value={analyticsConsent === 'granted'}
            onValueChange={(v) => setAnalyticsConsent(v ? 'granted' : 'denied')}
            trackColor={{ true: colors.accent, false: colors.track }}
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
  const styles = useStyles(makeStyles)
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
function PlanRows({ ids }: { ids: CravingTrigger[] }) {
  const styles = useStyles(makeStyles)
  const plans = useUserStore((s) => s.plans)
  const setPlan = useUserStore((s) => s.setPlan)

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
    <>
      {ids.map((id, i) => {
        const tactic = plans[id]
        return (
          <Pressable
            key={id}
            onPress={() => pick(id)}
            accessibilityRole="button"
            accessibilityHint="Change what you'll do"
            style={({ pressed }) => [
              styles.linkRow,
              i < ids.length - 1 && styles.rowBorder,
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
    </>
  )
}

function LinkRow({ title, onPress, last }: { title: string; onPress: () => void; last?: boolean }) {
  const colors = useColors()
  const styles = useStyles(makeStyles)
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.linkRow,
        styles.inRowCenter,
        !last && styles.rowBorder,
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text style={[styles.linkText, styles.flex]}>{title}</Text>
      <ChevronRight
        size={18}
        color={colors.textFaint}
      />
    </Pressable>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    card: { marginTop: 16 },
    // Its last row brings its own space below.
    cardOfRows: { paddingBottom: 6 },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabled: { opacity: 0.35 },
    date: { ...Rounded, color: colors.text, fontSize: 18, fontWeight: '800' },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceRaised,
      borderRadius: Radius.md,
      paddingRight: 14,
    },
    input: {
      // In a browser an unpositioned field would sit under the glass.
      position: 'relative',
      color: colors.text,
      fontSize: 16,
      backgroundColor: colors.surfaceRaised,
      borderRadius: Radius.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    /** Inside inputRow, which already draws the field's background. */
    inRow: { backgroundColor: 'transparent' },
    multi: { minHeight: 72, textAlignVertical: 'top' },
    code: { color: colors.textMuted, fontSize: 15, fontWeight: '600' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    afterInput: { marginTop: 12 },
    /** Two per row; flexGrow lets the pair fill the card exactly. */
    half: { flexBasis: '40%', flexGrow: 1 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowTitle: { color: colors.text, fontSize: 16, fontWeight: '500' },
    hint: { color: colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 3 },
    linkRow: { paddingVertical: 14 },
    inRowCenter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    hero: { alignItems: 'center', marginTop: 4, marginBottom: 8 },
    reason: { alignItems: 'center', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 6 },
    quote: {
      ...Rounded,
      color: colors.text,
      fontSize: 22,
      lineHeight: 29,
      fontWeight: '800',
      textAlign: 'center',
    },
    quoteLong: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
    reasonLabel: { color: colors.textFaint, fontSize: 14, marginTop: 6 },
    done: { ...Rounded, color: colors.accent, fontSize: 16, fontWeight: '800' },
    reasonField: { alignSelf: 'stretch', marginTop: 12 },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
    linkText: { color: colors.text, fontSize: 16 },
    planSet: { color: colors.success, fontSize: 15, fontWeight: '700' },
    disclaimer: { color: colors.textFaint, fontSize: 13, lineHeight: 18, marginTop: 20 },
    reset: { alignSelf: 'flex-start', paddingVertical: 14, marginTop: 8 },
    resetText: { color: colors.danger, fontSize: 16, fontWeight: '500' },
    version: { color: colors.textFaint, fontSize: 12, marginTop: 12 },
  })
