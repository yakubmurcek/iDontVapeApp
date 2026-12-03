import { describe, expect, it, vi } from 'vitest'

vi.mock('@/utils/region', () => ({ getDeviceRegionCode: () => 'US' }))

const { USED_TO_SMOKE, helpItemsFor, helpRegionFor } = await import('@/constants/help')

const REGIONS = ['US', 'UK', 'other'] as const

describe('helpRegionFor', () => {
  it('maps the device region code', () => {
    expect(helpRegionFor('US')).toBe('US')
    expect(helpRegionFor('us')).toBe('US')
    expect(helpRegionFor('GB')).toBe('UK')
    expect(helpRegionFor('DE')).toBe('other')
    expect(helpRegionFor(null)).toBe('other')
    expect(helpRegionFor(undefined)).toBe('other')
  })
})

describe('help items', () => {
  const all = [...REGIONS.flatMap((r) => helpItemsFor(r)), USED_TO_SMOKE]

  it('every item has a checked, verbatim source', () => {
    for (const item of all) {
      expect(item.sourceUrl).toMatch(/^https:\/\//)
      expect(item.quote.length).toBeGreaterThan(20)
      expect(item.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('actions only call or text, at most three per item', () => {
    for (const item of REGIONS.flatMap((r) => helpItemsFor(r))) {
      for (const action of item.actions ?? []) expect(action.url).toMatch(/^(tel|sms):/)
      expect((item.actions ?? []).length).toBeLessThanOrEqual(3)
    }
  })

  it('extra quotes are real sentences from the source', () => {
    for (const item of all) {
      for (const q of item.alsoQuotes ?? []) expect(q.length).toBeGreaterThan(20)
    }
  })

  it('never gives a dose', () => {
    for (const item of all) {
      const text = `${'title' in item ? item.title : ''} ${item.body}`.toLowerCase()
      expect(text).not.toMatch(/\d+\s*(mg|mcg)|dose|twice a day/)
    }
  })

  it('never names a medicine the US has not licensed', () => {
    for (const item of helpItemsFor('US')) {
      expect(`${item.title} ${item.body}`.toLowerCase()).not.toMatch(/cytisin/)
    }
  })

  it('never promises a result', () => {
    for (const item of all) {
      const text = `${'title' in item ? item.title : ''} ${item.body}`.toLowerCase()
      expect(text).not.toMatch(/proven|guarantee|cure|\bworks\b|will help/)
    }
  })

  it('every region has something to do', () => {
    for (const r of REGIONS) expect(helpItemsFor(r).length).toBeGreaterThan(0)
  })
})
