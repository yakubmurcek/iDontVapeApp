import { describe, expect, it } from 'vitest'

import { PRODUCT_IDS, type Plan } from '../utils/purchases'
import { welcomeFinePrint } from '../utils/welcomeCopy'

const plans: Plan[] = [
  {
    id: PRODUCT_IDS.yearly,
    period: 'year',
    displayPrice: '1 290,00 Kč',
    price: 1290,
    currency: 'CZK',
  },
  {
    id: PRODUCT_IDS.monthly,
    period: 'month',
    displayPrice: '199,00 Kč',
    price: 199,
    currency: 'CZK',
  },
]

describe('welcomeFinePrint', () => {
  it('says what is free, and what it costs to keep using it after that', () => {
    expect(welcomeFinePrint({ hoursLeft: null, plans, status: 'INACTIVE' })).toBe(
      'Free for 3 days, no card needed. To keep using it after that: 199,00 Kč a month or 1 290,00 Kč a year.',
    )
  })

  it('names no number when StoreKit gave none', () => {
    const text = welcomeFinePrint({ hoursLeft: null, plans: [], status: 'UNKNOWN' })
    expect(text).toContain('After that it needs a subscription.')
    expect(text).not.toMatch(/undefined|null|\$/)
  })

  it('shows the one plan StoreKit returned', () => {
    const text = welcomeFinePrint({ hoursLeft: null, plans: [plans[1]], status: 'INACTIVE' })
    expect(text).toContain('after that: 199,00 Kč a month.')
  })

  it('never overstates the free time left', () => {
    const at = (hoursLeft: number) => welcomeFinePrint({ hoursLeft, plans, status: 'INACTIVE' })
    expect(at(47)).toContain('about 1 day free')
    expect(at(48)).toContain('about 2 days free')
    expect(at(1)).toContain('1 hour free')
  })

  it('does not promise free days that are used up', () => {
    const text = welcomeFinePrint({ hoursLeft: 0, plans, status: 'INACTIVE' })
    expect(text).toContain("You've used the 3 free days")
    expect(text).toContain('To keep using it: 199,00 Kč a month or 1 290,00 Kč a year.')
    expect(text).not.toContain('no card needed')
  })

  it('reassures a possible subscriber while StoreKit has not answered', () => {
    const at = (status: 'UNKNOWN' | 'INACTIVE') => welcomeFinePrint({ hoursLeft: 0, plans, status })
    expect(at('UNKNOWN')).toContain("Already subscribed? You won't pay again.")
    expect(at('INACTIVE')).not.toContain('Already subscribed')
  })

  it('shows neither price nor free days to someone who already pays', () => {
    expect(welcomeFinePrint({ hoursLeft: 0, plans, status: 'ACTIVE' })).toBe('5 short questions.')
  })
})
