import { describe, expect, it } from 'vitest'
import { formatHourRange, parseAmount, relativeTime } from '../utils/format'

describe('parseAmount', () => {
  it('takes comma or dot decimals and ignores junk', () => {
    expect(parseAmount('12,50')).toBe(12.5)
    expect(parseAmount('450')).toBe(450)
    expect(parseAmount('$ 20')).toBe(20)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('.')).toBeNull()
  })

  it('reads thousands separators in either notation', () => {
    expect(parseAmount('1,000')).toBe(1000)
    expect(parseAmount('1.000')).toBe(1000)
    expect(parseAmount('1 000 Kč')).toBe(1000)
    expect(parseAmount('1,234.50')).toBe(1234.5)
    expect(parseAmount('1.234,50')).toBe(1234.5)
    expect(parseAmount('1,000,000')).toBe(1000000)
    expect(parseAmount('12.5')).toBe(12.5)
  })

  it('does not mistake decimals or stray separators for thousands', () => {
    expect(parseAmount('0.500')).toBe(0.5)
    expect(parseAmount(',500')).toBe(0.5)
    expect(parseAmount('12,50.')).toBe(12.5)
    expect(parseAmount('12,')).toBe(12)
    expect(parseAmount('1.2.3')).toBeNull()
    expect(parseAmount('1234.567')).toBe(1234.567)
    expect(parseAmount('1,00,000')).toBe(100000)
    expect(parseAmount('10,00,000.50')).toBe(1000000.5)
  })
})

describe('formatHourRange', () => {
  it('formats and wraps midnight', () => {
    expect(formatHourRange(18, 22)).toBe('6pm–10pm')
    expect(formatHourRange(22, 5)).toBe('10pm–5am')
    expect(formatHourRange(11, 14)).toBe('11am–2pm')
  })
})

describe('relativeTime', () => {
  const now = new Date(2026, 10, 29, 12, 0)
  it('describes recent times', () => {
    expect(relativeTime(new Date(2026, 10, 29, 11, 59, 30).toISOString(), now)).toBe('just now')
    expect(relativeTime(new Date(2026, 10, 29, 11, 15).toISOString(), now)).toBe('45 min ago')
    expect(relativeTime(new Date(2026, 10, 29, 9, 0).toISOString(), now)).toBe('3 h ago')
    expect(relativeTime(new Date(2026, 10, 28, 9, 0).toISOString(), now)).toBe('yesterday')
    expect(relativeTime(new Date(2026, 10, 25, 9, 0).toISOString(), now)).toBe('4 days ago')
  })
})
