/**
 * "Extra help": free people to talk to and medicine to ask about, picked by
 * the device region (constants/help.ts). Opened from "I'm craving" and
 * Settings.
 *
 * Why it exists (docs/psychology.md): an app alone helps a little; text
 * programmes and medication help more reliably, so the app points to them
 * instead of pretending to be enough. Nothing here is sent anywhere: the
 * buttons open the phone, Messages or the source page.
 */
import { CloudBuddy } from '@/components/cloud/CloudBuddy'
import { SheetScreen } from '@/components/sheet/SheetScreen'
import { SourceLink } from '@/components/today/StageCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { USED_TO_SMOKE, deviceHelpRegion, helpItemsFor } from '@/constants/help'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import React, { useEffect, useMemo } from 'react'
import { Alert, Linking, StyleSheet, Text, View, useWindowDimensions } from 'react-native'

export default function Help() {
  const styles = useStyles(makeStyles)
  const region = useMemo(deviceHelpRegion, [])
  const items = helpItemsFor(region)
  // Large accessibility text: the cloud goes above the lead instead of beside it.
  const stacked = useWindowDimensions().fontScale > 1.5

  useEffect(() => {
    track(ANALYTICS_EVENTS.helpOpened, { region })
  }, [region])

  const open = async (url: string, id: string) => {
    track(ANALYTICS_EVENTS.helpActionTapped, { item: id })
    try {
      await Linking.openURL(url)
    } catch {
      // A device without calling or texting (iPad, simulator).
      Alert.alert("Can't open that here", 'Use a phone to call or text this number.')
    }
  }

  return (
    <SheetScreen title="Extra help">
      <View style={[styles.hello, stacked && styles.helloStacked]}>
        <CloudBuddy
          size={96}
          mood="soft"
        />
        <Text style={[styles.lead, !stacked && styles.flex]}>
          You don&apos;t have to do this alone. A coach, a doctor or medicine can help a lot, and
          they work alongside this app.
        </Text>
      </View>

      {items.map((item) => (
        <Card
          key={item.id}
          style={styles.card}
        >
          <Text
            style={styles.title}
            accessibilityRole="header"
          >
            {item.title}
          </Text>
          <Text style={styles.body}>{item.body}</Text>
          {item.actions?.map((action) => (
            <View
              key={action.url}
              style={styles.action}
            >
              <Button
                title={action.label}
                variant="secondary"
                onPress={() => void open(action.url, item.id)}
              />
            </View>
          ))}
          <SourceLink
            stage={item}
            kind="help"
            lines={2}
          />
        </Card>
      ))}

      <Text style={styles.note}>{USED_TO_SMOKE.body}</Text>
      <SourceLink
        stage={USED_TO_SMOKE}
        kind="help"
        lines={2}
      />

      <Text style={styles.disclaimer}>
        General information, not medical advice. In an emergency, call your local emergency number.
      </Text>
    </SheetScreen>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    hello: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
    helloStacked: { flexDirection: 'column', alignItems: 'flex-start' },
    flex: { flex: 1 },
    lead: { color: colors.textMuted, fontSize: 16, lineHeight: 23 },
    card: { marginTop: 16 },
    title: { ...Rounded, color: colors.text, fontSize: 19, fontWeight: '800' },
    body: { color: colors.textMuted, fontSize: 16, lineHeight: 23, marginTop: 6 },
    action: { marginTop: 12 },
    note: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 24 },
    disclaimer: { color: colors.textFaint, fontSize: 13, lineHeight: 19, marginTop: 24 },
  })
