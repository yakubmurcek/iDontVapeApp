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

  it('actions only call or text', () => {
    for (const item of REGIONS.flatMap((r) => helpItemsFor(r))) {
      if (item.action) expect(item.action.url).toMatch(/^(tel|sms):/)
    }
  })

  it('never names a medicine the US has not licensed', () => {
    for (const item of helpItemsFor('US')) {
      expect(`${item.title} ${item.body}`.toLowerCase()).not.toMatch(/cytisin/)
    }
  })

  it('never promises a result', () => {
    for (const item of all) {
      expect(item.body.toLowerCase()).not.toMatch(/proven|guarantee|cure/)
    }
  })

  it('every region has something to do', () => {
    for (const r of REGIONS) expect(helpItemsFor(r).length).toBeGreaterThan(0)
  })
})
