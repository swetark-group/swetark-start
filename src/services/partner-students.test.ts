import { describe, expect, it } from 'vitest'
import { cleanPartnerCode, isPartnerCode } from './partner-students'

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
