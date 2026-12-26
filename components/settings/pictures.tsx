/**
 * Small pictures drawn from the person's own settings, so the Settings screen
 * shows their quit at a glance: the day they started, what a week cost, the
 * hours cravings hit, and what they planned to do. Decoration only: the tile
 * around each one speaks its value.
 */
import { Gem, GemFill } from '@/components/ui/Gem'
import { Orb } from '@/components/ui/OrbTile'
import { Rounded } from '@/constants/Colors'
import type { Palette } from '@/constants/Palettes'
import { useColors, useStyles } from '@/hooks/useColors'
import { TACTIC_ART, TRIGGER_ART } from '@/constants/cravingArt'
import type { CravingTrigger, Tactic } from '@/store/logsStore'
import { currencySymbol } from '@/utils/quit'
import React, { useId } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg'

const SIZE = 52

/** A page torn off a calendar. */
export function CalendarPage({ date }: { date: Date }) {
  const styles = useStyles(makeStyles)
  return (
    <View style={styles.page}>
      <View style={styles.pageTop}>
        <GemFill
          color="pink"
          radius={0}
        />
        <Text
          style={styles.month}
          allowFontScaling={false}
          numberOfLines={1}
        >
          {date.toLocaleDateString(undefined, { month: 'short' })}
        </Text>
      </View>
      <Text
        style={styles.dayNumber}
        allowFontScaling={false}
      >
        {date.getDate()}
      </Text>
    </View>
  )
}

/** A coin in their currency, with one behind it. */
export function Coins({ currency, locale }: { currency: string; locale?: string }) {
  const styles = useStyles(makeStyles)
  const symbol = currencySymbol(currency, locale)
  return (
    <View style={styles.coins}>
      <Gem
        color="peach"
        size={46}
        style={styles.coinBack}
      />
      <Gem
        color="peach"
        size={46}
      >
        <Text
          style={[styles.symbol, symbol.length > 1 && styles.symbolSmall]}
          allowFontScaling={false}
          numberOfLines={1}
        >
          {symbol}
        </Text>
      </Gem>
    </View>
  )
}

/** A 24-hour dial, midnight on top; the craving hours glow. No window = the whole ring, dim. */
export function DayDial({ start, end }: { start?: number; end?: number }) {
  const colors = useColors()
  // Ids are shared by the whole page in a browser.
  const glow = `dial${useId().replace(/\W/g, '')}`
  const r = 21
  const c = SIZE / 2
  const at = (hour: number) => {
    const a = (hour / 24) * 2 * Math.PI - Math.PI / 2
    return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) }
  }
  let arc: string | null = null
  if (start !== undefined && end !== undefined) {
    const a = at(start)
    const b = at(end)
    const hours = (end - start + 24) % 24
    arc = `M${a.x} ${a.y}A${r} ${r} 0 ${hours > 12 ? 1 : 0} 1 ${b.x} ${b.y}`
  }
  return (
    <Svg
      width={SIZE}
      height={SIZE}
    >
      <Defs>
        <SvgGradient
          id={glow}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <Stop
            offset="0"
            stopColor="#FFC2DC"
          />
          <Stop
            offset="1"
            stopColor="#F2609F"
          />
        </SvgGradient>
      </Defs>
      <Circle
        cx={c}
        cy={c}
        r={r}
        stroke={arc ? colors.track : colors.lilacStrong}
        strokeWidth={8}
        fill="none"
      />
      {arc ? (
        <Path
          d={arc}
          stroke={`url(#${glow})`}
          strokeWidth={8}
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * 2 * Math.PI - Math.PI / 2
        return (
          <Circle
            key={h}
            cx={c + 11 * Math.cos(a)}
            cy={c + 11 * Math.sin(a)}
            r={1.5}
            fill={colors.textFaint}
          />
        )
      })}
    </Svg>
  )
}

/** What sets it off, overlapped by what they'll do about it. */
export function PlanPair({ trigger, tactic }: { trigger: CravingTrigger; tactic?: Tactic }) {
  const styles = useStyles(makeStyles)
  return (
    <View style={styles.pair}>
      <Orb
        art={TRIGGER_ART[trigger]}
        size={46}
      />
      {tactic ? (
        <View style={styles.second}>
          <Orb
            art={TACTIC_ART[tactic]}
            size={46}
            on
          />
        </View>
      ) : null}
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    page: {
      width: 48,
      height: SIZE,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      boxShadow: '0 4px 10px -2px rgba(60,50,140,0.35)',
    },
    pageTop: {
      alignSelf: 'stretch',
      height: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.fillPink,
    },
    month: { ...Rounded, color: colors.onAccent, fontSize: 11, fontWeight: '800' },
    dayNumber: {
      ...Rounded,
      color: colors.onAccent,
      fontSize: 23,
      lineHeight: 32,
      fontWeight: '900',
    },
    coins: { width: 62, height: SIZE, justifyContent: 'center' },
    coinBack: { position: 'absolute', left: 16, opacity: 0.55 },
    symbol: { ...Rounded, color: colors.onAccent, fontSize: 24, fontWeight: '900' },
    symbolSmall: { fontSize: 16 },
    pair: { flexDirection: 'row', alignItems: 'center', height: SIZE },
    second: { marginLeft: -12 },
  })
