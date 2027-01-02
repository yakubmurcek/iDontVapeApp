import { describe, expect, it } from 'vitest'
import { formatHourRange, formatTime, parseAmount } from '../utils/format'

describe('parseAmount', () => {
  it('takes comma or dot decimals and ignores junk', () => {
    expect(parseAmount('12,50')).toBe(12.5)
    expect(parseAmount('450')).toBe(450)
    expect(parseAmount('٤٥٫٥')).toBe(45.5)
    expect(parseAmount('۱۲')).toBe(12)
    expect(parseAmount('९०')).toBe(90)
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

describe('formatTime', () => {
  it('shows a stored reminder time the way the log shows times', () => {
    expect(formatTime('20:00')).toBe('8pm')
    expect(formatTime('21:30')).toBe('9:30pm')
    expect(formatTime('00:05')).toBe('12:05am')
  })
})
