import { describe, expect, it } from 'vitest'
import { cleanPartnerCode, isPartnerCode, parseDomains } from './partner-students'

describe('partner code', () => {
  it('ignores case, spaces and dashes', () => {
    expect(cleanPartnerCode(' ab12-cd34 ef ')).toBe('AB12CD34EF')
    expect(isPartnerCode(' ab12-cd34 ef ')).toBe(true)
  })
  it('refuses codes of the wrong shape', () => {
    expect(isPartnerCode('')).toBe(false)
    expect(isPartnerCode('ABC')).toBe(false)
    expect(isPartnerCode('GGGGGGGGGG')).toBe(false)
  })
})

describe('parseDomains', () => {
  it('lower-cases, drops @, splits on commas, spaces and semicolons, and removes duplicates', () => {
    expect(parseDomains(' @Uni.AC.in, uni.ac.in; other.edu  third.org ')).toEqual([
      'uni.ac.in',
      'other.edu',
      'third.org',
    ])
  })
  it('returns an empty list for blank input', () => {
    expect(parseDomains('  ,; ')).toEqual([])
  })
})
