/** Small display helpers shared by several screens. Pure. */
import { parseTimeString } from '@/utils/notificationPlan'
import { MS_PER_DAY, MS_PER_HOUR } from '@/utils/quit'

/** An Arabic, Persian or Hindi number pad types its own digits and separators. */
function westernDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F]/g, (d) =>
      String((d.charCodeAt(0) - (d >= '\u0966' ? 6 : 0)) & 15),
    )
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
}

/**
 * A typed amount in any common notation. "12,50" and "12.50" are twelve and a
 * half; "1,000", "1 000" and "1.000" are a thousand; "1,234.50" and
 * "1.234,50" both work. A lone separator is read as thousands only after 1-3
 * digits (not starting with 0) and before exactly three. null when nothing
 * usable.
 */
export function parseAmount(text: string): number | null {
  let s = westernDigits(text)
    .replace(/[^0-9.,]/g, '')
    .replace(/[.,]+$/, '')
  if (!/[0-9]/.test(s)) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: the later one is the decimal separator.
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    const [whole, fraction, ...rest] = s.split(decimal)
    if (rest.length) return null
    if (!isThousandsGrouped(whole.split(thousands))) return null
    s = `${whole.split(thousands).join('')}.${fraction}`
  } else if (lastDot >= 0 || lastComma >= 0) {
    const parts = s.split(lastDot >= 0 ? '.' : ',')
    if (isThousandsGrouped(parts)) s = parts.join('')
    else if (parts.length === 2) s = `${parts[0] || '0'}.${parts[1]}`
    else return null
  }
  const value = Number(s)
  return Number.isFinite(value) ? value : null
}

/**
 * Digit groups split at a thousands separator: a 1-3 digit head without a
 * leading 0, then 3-digit groups ("1,234,567"), or Indian lakh grouping with
 * 2-digit groups before the last 3 ("1,00,000").
 */
function isThousandsGrouped(parts: string[]): boolean {
  if (parts.length < 2) return parts.length === 1
  const [head, ...groups] = parts
  if (!/^[1-9]\d{0,2}$/.test(head) || !/^\d{3}$/.test(groups[groups.length - 1])) return false
  const middle = groups.slice(0, -1)
  return middle.every((g) => /^\d{3}$/.test(g)) || middle.every((g) => /^\d{2}$/.test(g))
}

/** The share picture's two lines: days, hours on day one, never "0 days". */
export function shareHeadline(runMs: number): { kicker: string; big: string } {
  if (!(runMs >= MS_PER_HOUR)) return { kicker: 'My vape-free run', big: 'starts now' }
  const inDays = runMs >= MS_PER_DAY
  const n = Math.floor(runMs / (inDays ? MS_PER_DAY : MS_PER_HOUR))
  return {
    kicker: "I haven't vaped in",
    big: `${n} ${inDays ? 'day' : 'hour'}${n === 1 ? '' : 's'}`,
  }
}

/** When the total starts moving again after a slip; null while it grows. */
export function totalRestLine(restMs: number): string | null {
  if (!(restMs > 0)) return null
  const hours = Math.ceil(restMs / MS_PER_HOUR)
  if (hours <= 1) return 'The total takes a short rest and grows again within the hour.'
  return `The total rests now and grows again in about ${hours} hours.`
}

/** 18, 22 -> "6pm–10pm"; wraps midnight fine (22, 5 -> "10pm–5am"). */
export function formatHourRange(start: number, end: number): string {
  const fmt = (h: number) => {
    const hour = ((h % 24) + 24) % 24
    const period = hour >= 12 ? 'pm' : 'am'
    const display = hour % 12 === 0 ? 12 : hour % 12
    return `${display}${period}`
  }
  return `${fmt(start)}–${fmt(end)}`
}

/** 20, 0 -> "8pm"; 17, 30 -> "5:30pm" (same style as formatHourRange). */
export function formatClock(hour: number, minute: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  const period = h >= 12 ? 'pm' : 'am'
  const display = h % 12 === 0 ? 12 : h % 12
  return minute > 0
    ? `${display}:${String(minute).padStart(2, '0')}${period}`
    : `${display}${period}`
}

/** A stored "HH:MM" as the app shows times: "20:00" -> "8pm". */
export function formatTime(time: string): string {
  const { hour, minute } = parseTimeString(time)
  return formatClock(hour, minute)
}
