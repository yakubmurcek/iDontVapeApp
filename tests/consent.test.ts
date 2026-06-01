import { describe, expect, it } from 'vitest'
import { bucketDaysClean, resolveInitialConsent, shouldPromptForConsent } from '../utils/consent'

describe('resolveInitialConsent', () => {
  it('keeps a stored granted/denied decision regardless of region', () => {
    expect(resolveInitialConsent('granted', true)).toBe('granted')
    expect(resolveInitialConsent('granted', false)).toBe('granted')
    expect(resolveInitialConsent('denied', true)).toBe('denied')
    expect(resolveInitialConsent('denied', false)).toBe('denied')
  })

  it('auto-grants an unset user outside the EEA/UK (opt-out)', () => {
    expect(resolveInitialConsent('unset', false)).toBe('granted')
  })

  it('leaves an unset user in the EEA/UK awaiting the prompt (opt-in)', () => {
    expect(resolveInitialConsent('unset', true)).toBe('unset')
  })
})

describe('shouldPromptForConsent', () => {
  it('prompts only an unset user in a consent-required region', () => {
    expect(shouldPromptForConsent('unset', true)).toBe(true)
    expect(shouldPromptForConsent('unset', false)).toBe(false)
    expect(shouldPromptForConsent('granted', true)).toBe(false)
    expect(shouldPromptForConsent('denied', true)).toBe(false)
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
