import type { VapingLog } from '../store/logsStore'
import { calendarDaysBetween, lastVapeAt, monthWeeks, withTimeOf } from '../utils/calendar'
import { logsByDay } from '../utils/checkins'
import { currencySymbol } from '../utils/quit'
import { SOS_MS, formatCountdown, mixHex, seaCalm, sosRemainingMs, sosStart } from '../utils/sos'
import { describe, expect, it } from 'vitest'

describe('craving countdown', () => {
  const t0 = 1_000_000
  it('resumes while it is running', () => {
    expect(sosStart(t0, t0 + 60_000)).toBe(t0)
    expect(sosRemainingMs(t0, t0 + 60_000)).toBe(SOS_MS - 60_000)
  })
  it('starts over when there is none, it ran out, or the clock went back', () => {
    expect(sosStart(null, t0)).toBe(t0)
    expect(sosStart(t0, t0 + SOS_MS)).toBe(t0 + SOS_MS)
    expect(sosStart(t0, t0 - 5000)).toBe(t0 - 5000)
  })
  it('formats minutes and seconds', () => {
    expect(formatCountdown(760_000)).toBe('12:40')
    expect(formatCountdown(5_900)).toBe('0:05')
    expect(formatCountdown(-1)).toBe('0:00')
  })
})

describe('month calendar', () => {
  it('lays out whole weeks from the first weekday', () => {
    // December 2026 starts on a Tuesday.
    const monday = monthWeeks(2026, 11, 1)
    expect(monday[0].findIndex(Boolean)).toBe(1)
    expect(monthWeeks(2026, 11, 0)[0].findIndex(Boolean)).toBe(2)
    expect(monday.every((w) => w.length === 7)).toBe(true)
    expect(monday.flat().filter(Boolean)).toHaveLength(31)
  })
  it('handles a leap February', () => {
    expect(monthWeeks(2028, 1).flat().filter(Boolean)).toHaveLength(29)
  })
  it('turns the onboarding answer into the right calendar day', () => {
    const late = new Date(2026, 11, 23, 23, 30)
    // 175 calendar days back, across the autumn clock change.
    const july = lastVapeAt({ lastVapeDaysAgo: 175, lastVapeOn: null }, late)
    expect([july.getMonth(), july.getDate(), july.getHours()]).toEqual([6, 1, 23])
    // A picked day stays that day, whatever the count or the day it is finished.
    const on = new Date(2026, 11, 1, 12).toISOString()
    expect(lastVapeAt({ lastVapeDaysAgo: 0, lastVapeOn: on }, late).getDate()).toBe(1)
    expect(lastVapeAt({ lastVapeDaysAgo: 0, lastVapeOn: null }, late)).toEqual(late)
  })
  it('keeps the time of day', () => {
    const d = withTimeOf(new Date(2026, 5, 3, 12), new Date(2026, 11, 6, 9, 12))
    expect([d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([5, 3, 9, 12])
  })
})

describe('logsByDay', () => {
  const log = (d: Date): VapingLog => ({
    id: String(d.getTime()),
    timestamp: d.toISOString(),
    entryType: 'checkIn',
  })
  it('groups by local day, newest first', () => {
    const now = new Date(2026, 11, 23, 10)
    const sections = logsByDay(
      [
        log(new Date(2026, 11, 23, 9)),
        log(new Date(2026, 11, 22, 21)),
        log(new Date(2026, 11, 22, 8)),
        log(new Date(2025, 11, 1, 8)),
      ],
      now,
    )
    expect(sections.map((s) => s.data.length)).toEqual([1, 2, 1])
    expect(sections.slice(0, 2).map((s) => s.title)).toEqual(['Today', 'Yesterday'])
    expect(sections[2].title).toContain('2025')
  })
  it('lists a check-in under the day it closed, after a flight too', () => {
    const now = new Date(2026, 11, 23, 10)
    // Closed on the 22nd at home; its moment is already the 23rd here.
    const closed = { ...log(new Date(2026, 11, 23, 3)), day: '2026-12-22' }
    const slip = { ...log(new Date(2026, 11, 23, 2)), entryType: 'relapse' as const }
    const sections = logsByDay([closed, slip, log(new Date(2026, 11, 22, 8))], now)
    expect(sections.map((s) => [s.title, s.data.length])).toEqual([
      ['Today', 1],
      ['Yesterday', 2],
    ])
  })
})

describe('the sea behind the countdown', () => {
  it('starts wild, ends calm and never leaves 0..1', () => {
    expect(seaCalm(0)).toBe(0)
    expect(seaCalm(1)).toBe(1)
    expect(seaCalm(2)).toBe(1)
    expect(seaCalm(-1)).toBe(0)
    expect(seaCalm(NaN)).toBe(0)
    expect(seaCalm(0.3)).toBeGreaterThan(0.3)
  })
  it('mixes colours along the three stops', () => {
    const stops = ['#000000', '#808080', '#ffffff'] as const
    expect(mixHex(stops, 0)).toBe('#000000')
    expect(mixHex(stops, 0.5)).toBe('#808080')
    expect(mixHex(stops, 1)).toBe('#ffffff')
    expect(mixHex(stops, 0.25)).toBe('#404040')
  })
})

describe('currencySymbol', () => {
  it('gives the short symbol, and the code when there is none', () => {
    expect(currencySymbol('USD', 'en-US')).toBe('$')
    expect(currencySymbol('CZK', 'cs-CZ')).toBe('Kč')
    expect(currencySymbol('PLN', 'pl-PL')).toBe('zł')
    expect(currencySymbol('nope', 'en-US')).toBe('nope')
    expect(currencySymbol('USD', 'ar-EG')).not.toMatch(/\p{Nd}/u)
  })
})

describe('calendarDaysBetween', () => {
  it('counts dates, not blocks of 24 hours', () => {
    expect(calendarDaysBetween(new Date(2026, 11, 23, 22), new Date(2026, 11, 24, 7))).toBe(1)
    expect(calendarDaysBetween(new Date(2026, 11, 24, 1), new Date(2026, 11, 24, 23))).toBe(0)
    // Across both clock changes.
    expect(calendarDaysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30))).toBe(2)
    expect(calendarDaysBetween(new Date(2026, 9, 24), new Date(2026, 9, 26))).toBe(2)
  })
})
