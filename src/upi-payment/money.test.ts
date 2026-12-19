import { describe, expect, it } from 'vitest'
import { formatRupees, paiseToPlain, rupeesToPaise, splitGst } from './money'

describe('UPI trial money', () => {
  it('splits Rs 1180 into 1000 + 90 + 90 within the same state', () => {
    expect(splitGst(118000, true)).toEqual({ taxable: 100000, cgst: 9000, sgst: 9000, igst: 0 })
  })
  it('splits Rs 1 into 85 paise + 15 paise IGST for another state', () => {
    expect(splitGst(100, false)).toEqual({ taxable: 85, cgst: 0, sgst: 0, igst: 15 })
  })
  it('keeps every paisa when the GST is odd', () => {
    const s = splitGst(101, true)
    expect(s).toEqual({ taxable: 86, cgst: 7, sgst: 8, igst: 0 })
    expect(s.taxable + s.cgst + s.sgst + s.igst).toBe(101)
  })
  it('always adds up to the total', () => {
    for (const total of [100, 199, 1000, 5900, 118000, 123457, 99999999]) {
      for (const same of [true, false]) {
        const s = splitGst(total, same)
        expect(s.taxable + s.cgst + s.sgst + s.igst).toBe(total)
      }
    }
  })
  it('turns rupees typed by a person into whole paise', () => {
    expect(rupeesToPaise('1')).toBe(100)
    expect(rupeesToPaise('1180.50')).toBe(118050)
    expect(rupeesToPaise('0.001')).toBeNull()
    expect(rupeesToPaise('abc')).toBeNull()
    expect(rupeesToPaise('')).toBeNull()
  })
  it('shows paise as rupees', () => {
    expect(paiseToPlain(118000)).toBe('1180.00')
    expect(formatRupees(100)).toContain('1')
  })
})
