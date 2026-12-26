import { describe, expect, it } from 'vitest'
import { bucketDaysClean, shouldPromptForConsent } from '../utils/consent'

describe('shouldPromptForConsent', () => {
  it('asks everyone who has not answered, and nobody else', () => {
    expect(shouldPromptForConsent('unset')).toBe(true)
    expect(shouldPromptForConsent('granted')).toBe(false)
    expect(shouldPromptForConsent('denied')).toBe(false)
  })
})

describe('bucketDaysClean', () => {
  it('maps day counts to coarse buckets', () => {
    expect(bucketDaysClean(-5)).toBe('0')
    expect(bucketDaysClean(0)).toBe('0')
    expect(bucketDaysClean(1)).toBe('1-3')
    expect(bucketDaysClean(3)).toBe('1-3')
    expect(bucketDaysClean(4)).toBe('4-7')
    expect(bucketDaysClean(7)).toBe('4-7')
    expect(bucketDaysClean(8)).toBe('8-30')
    expect(bucketDaysClean(30)).toBe('8-30')
    expect(bucketDaysClean(31)).toBe('31-90')
    expect(bucketDaysClean(90)).toBe('31-90')
    expect(bucketDaysClean(91)).toBe('90+')
    expect(bucketDaysClean(500)).toBe('90+')
  })
})
