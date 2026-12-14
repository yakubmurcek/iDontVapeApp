import { describe, expect, it } from 'vitest'

import {
  PRODUCT_IDS,
  failureCode,
  isUserCancel,
  nextStatus,
  perMonthPrice,
  statusFromActive,
  toPlans,
  yearlySavingPercent,
  type Plan,
} from '../utils/purchases'

const yearly = { id: PRODUCT_IDS.yearly, displayPrice: '$49.99', price: 49.99, currency: 'USD' }
const monthly = { id: PRODUCT_IDS.monthly, displayPrice: '$7.99', price: 7.99, currency: 'USD' }

describe('toPlans', () => {
  it('puts yearly first whatever order StoreKit returns', () => {
    expect(toPlans([monthly, yearly]).map((p) => p.period)).toEqual(['year', 'month'])
  })

  it('leaves out a product StoreKit did not return, and unknown products', () => {
    expect(toPlans([monthly, { ...yearly, id: 'something_else' }]).map((p) => p.id)).toEqual([
      PRODUCT_IDS.monthly,
    ])
    expect(toPlans([])).toEqual([])
  })

  it("keeps StoreKit's formatted price and drops a missing numeric one", () => {
    const [plan] = toPlans([{ ...yearly, displayPrice: '49,99 €', price: null, currency: 'EUR' }])
    expect(plan.displayPrice).toBe('49,99 €')
    expect(plan.price).toBeNull()
  })
})

describe('perMonthPrice', () => {
  const [year, month] = toPlans([yearly, monthly]) as [Plan, Plan]

  it('shows the yearly price per month, rounded down', () => {
    expect(perMonthPrice(year, 'en-US')).toBe('$4.16')
  })

  it('has no line for the monthly plan or an unknown price', () => {
    expect(perMonthPrice(month, 'en-US')).toBeNull()
    expect(perMonthPrice({ ...year, price: null }, 'en-US')).toBeNull()
    expect(perMonthPrice({ ...year, currency: '' }, 'en-US')).toBeNull()
  })
})

describe('yearlySavingPercent', () => {
  it('compares a year against twelve monthly payments', () => {
    expect(yearlySavingPercent(toPlans([yearly, monthly]))).toBe(47)
  })

  it('is null when a price is missing or there is no saving', () => {
    expect(yearlySavingPercent(toPlans([yearly]))).toBeNull()
    expect(yearlySavingPercent(toPlans([{ ...yearly, price: 120 }, monthly]))).toBeNull()
  })
})

describe('statusFromActive', () => {
  it('is ACTIVE only for an active entitlement to one of our products', () => {
    expect(statusFromActive([{ productId: PRODUCT_IDS.monthly, isActive: true }])).toBe('ACTIVE')
    expect(statusFromActive([{ productId: PRODUCT_IDS.monthly, isActive: false }])).toBe('INACTIVE')
    expect(statusFromActive([{ productId: 'other_app_thing', isActive: true }])).toBe('INACTIVE')
    expect(statusFromActive([])).toBe('INACTIVE')
  })
})

describe('nextStatus', () => {
  it('never changes the status on a failed read (fail closed, no lockout)', () => {
    expect(nextStatus('UNKNOWN', null)).toBe('UNKNOWN')
    expect(nextStatus('ACTIVE', null)).toBe('ACTIVE')
  })

  it('takes a successful read as the truth, including an expiry', () => {
    expect(nextStatus('UNKNOWN', 'INACTIVE')).toBe('INACTIVE')
    expect(nextStatus('ACTIVE', 'INACTIVE')).toBe('INACTIVE')
    expect(nextStatus('INACTIVE', 'ACTIVE')).toBe('ACTIVE')
  })
})

describe('purchase errors', () => {
  it('tells a closed purchase sheet apart from a failure', () => {
    expect(isUserCancel({ code: 'user-cancelled' })).toBe(true)
    expect(isUserCancel({ code: 'network-error' })).toBe(false)
    expect(isUserCancel(null)).toBe(false)
  })

  it("reports failures by a short code, never StoreKit's free text", () => {
    expect(failureCode({ code: 'network-error' })).toBe('network-error')
    expect(failureCode(undefined)).toBe('unknown')
    expect(failureCode({ code: 'x'.repeat(100) })).toHaveLength(60)
  })
})
