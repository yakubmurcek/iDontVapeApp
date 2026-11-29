/** Small display helpers shared by several screens. Pure. */

/**
 * A typed amount in any common notation. "12,50" and "12.50" are twelve and a
 * half; "1,000", "1 000" and "1.000" are a thousand; "1,234.50" and
 * "1.234,50" both work. A single separator followed by exactly three digits
 * is read as thousands. null when nothing usable.
 */
export function parseAmount(text: string): number | null {
  let s = text.replace(/[^0-9.,]/g, '')
  if (!/[0-9]/.test(s)) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: the later one is the decimal separator.
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    s = s.split(thousands).join('').replace(decimal, '.')
  } else {
    const sep = lastDot >= 0 ? '.' : lastComma >= 0 ? ',' : null
    if (sep) {
      const parts = s.split(sep)
      const thousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3)
      s = thousands ? parts.join('') : parts.join('.')
    }
  }
  const value = Number(s)
  return Number.isFinite(value) ? value : null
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

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", or a date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso)
  const diff = now.getTime() - then.getTime()
  if (!Number.isFinite(diff) || diff < 60_000) return 'just now'
  const min = Math.floor(diff / 60_000)
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ago`
  const days = Math.floor(h / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
