import { describe, expect, it } from 'vitest'

import {
  PRODUCT_IDS,
  failureCode,
  isDeferred,
  isOurProduct,
  isUserCancel,
  restoreOutcome,
  msUntilExpiryCheck,
  nextStatus,
  statusFromEntitlements,
  formatLike,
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

  it('writes the per-month price the way the store wrote the billed one', () => {
    const czk = { ...year, price: 1290, currency: 'CZK', displayPrice: '1\u00a0290,00\u00a0Kč' }
    expect(perMonthPrice(czk, 'en-US')).toBe('107,50\u00a0Kč')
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

describe('statusFromEntitlements', () => {
  it('is ACTIVE for any current entitlement to our products, even past its expiry (grace period)', () => {
    expect(statusFromEntitlements([{ productId: PRODUCT_IDS.yearly, expiresAt: 1 }])).toBe('ACTIVE')
    expect(statusFromEntitlements([{ productId: PRODUCT_IDS.monthly }])).toBe('ACTIVE')
  })

  it('ignores other products and an empty list', () => {
    expect(statusFromEntitlements([{ productId: 'tip_jar' }])).toBe('INACTIVE')
    expect(statusFromEntitlements([])).toBe('INACTIVE')
  })
})

describe('msUntilExpiryCheck', () => {
  const now = 1_000_000

  it('waits until just after the soonest future expiry of ours', () => {
    expect(
      msUntilExpiryCheck(
        [
          { productId: PRODUCT_IDS.yearly, expiresAt: now + 50_000 },
          { productId: PRODUCT_IDS.monthly, expiresAt: now + 10_000 },
          { productId: 'other', expiresAt: now + 1_000 },
        ],
        now,
      ),
    ).toBe(12_000)
  })

  it('has nothing to wait for when every expiry is past or missing', () => {
    expect(
      msUntilExpiryCheck([{ productId: PRODUCT_IDS.yearly, expiresAt: now - 1 }], now),
    ).toBeNull()
    expect(msUntilExpiryCheck([{ productId: PRODUCT_IDS.yearly }], now)).toBeNull()
  })

  it('caps the wait to what a JS timer can hold', () => {
    const far = msUntilExpiryCheck(
      [{ productId: PRODUCT_IDS.yearly, expiresAt: now + 400 * 86_400_000 }],
      now,
    )
    expect(far).toBe(2 ** 31 - 1)
  })
})

describe('Ask to Buy and product checks', () => {
  it('tells a purchase waiting for a parent apart from a failure', () => {
    expect(isDeferred({ code: 'deferred-payment' })).toBe(true)
    expect(isDeferred({ code: 'user-cancelled' })).toBe(false)
  })

  it('knows our products only', () => {
    expect(isOurProduct(PRODUCT_IDS.monthly)).toBe(true)
    expect(isOurProduct('other')).toBe(false)
    expect(isOurProduct(null)).toBe(false)
  })
})

describe('formatLike', () => {
  it('copies symbol, decimal and grouping marks', () => {
    expect(formatLike('$49.99', 4.16)).toBe('$4.16')
    expect(formatLike('49,99 €', 4.16)).toBe('4,16 €')
    expect(formatLike('1 290,00 Kč', 1075.5)).toBe('1 075,50 Kč')
    expect(formatLike('$1,234.00', 1234.5)).toBe('$1,234.50')
  })

  it('keeps a currency without decimals whole', () => {
    expect(formatLike('¥6,000', 500)).toBe('¥500')
    expect(formatLike('¥6,000', 5000)).toBe('¥5,000')
  })

  it('can drop the decimals', () => {
    expect(formatLike('1 290,00 Kč', 229, 0)).toBe('229 Kč')
    expect(formatLike('1 290,00 Kč', 26000, 0)).toBe('26 000 Kč')
  })

  it('gives up on a string with no number', () => {
    expect(formatLike('Free', 1)).toBeNull()
  })
})

describe('restoreOutcome', () => {
  it('says there is nothing to restore only when Apple answered', () => {
    expect(restoreOutcome('INACTIVE', true)).toBe('INACTIVE')
    expect(restoreOutcome('INACTIVE', false)).toBeNull()
  })

  it('still unlocks a subscriber when the sync was refused (Screen Time)', () => {
    expect(restoreOutcome('ACTIVE', false)).toBe('ACTIVE')
  })
})
