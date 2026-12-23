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
  it('says what is free, then the local price, and that nothing starts by itself', () => {
    expect(welcomeFinePrint({ hoursLeft: null, plans, status: 'INACTIVE' })).toBe(
      'Free for 3 days, no card needed. Then 199,00 Kč a month or 1 290,00 Kč a year, only if you subscribe.',
    )
  })

  it('names no number when StoreKit gave none', () => {
    const text = welcomeFinePrint({ hoursLeft: null, plans: [], status: 'UNKNOWN' })
    expect(text).toContain('Then paid, only if you subscribe.')
    expect(text).not.toMatch(/undefined|null|\$/)
  })

  it('shows the one plan StoreKit returned', () => {
    const text = welcomeFinePrint({ hoursLeft: null, plans: [plans[1]], status: 'INACTIVE' })
    expect(text).toContain('Then 199,00 Kč a month, only')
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
    expect(text).toContain("To go on, it's 199,00 Kč a month or 1 290,00 Kč a year.")
    expect(text).not.toContain('no card needed')
  })

  it('shows neither price nor free days to someone who already pays', () => {
    expect(welcomeFinePrint({ hoursLeft: 0, plans, status: 'ACTIVE' })).toBe('5 short questions.')
  })
})
