import { describe, expect, it } from 'vitest'
import { feeTotalPaise, formatRupees, paiseToPlain, percentLabel, rupeesToPaise, splitGst } from './money'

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
  it('splits at any rate, as the database does', () => {
    expect(splitGst(105000, true, 5)).toEqual({ taxable: 100000, cgst: 2500, sgst: 2500, igst: 0 })
    expect(splitGst(105000, false, 5)).toEqual({ taxable: 100000, cgst: 0, sgst: 0, igst: 5000 })
    expect(splitGst(102500, true, 2.5)).toEqual({ taxable: 100000, cgst: 1250, sgst: 1250, igst: 0 })
    expect(splitGst(70000, true, 0)).toEqual({ taxable: 70000, cgst: 0, sgst: 0, igst: 0 })
  })
  it('adds up to the total at any rate', () => {
    for (const rate of [0, 0.1, 2.5, 5, 12, 18, 28, 100]) {
      for (const total of [100, 101, 199, 1234, 118000, 99999999]) {
        const s = splitGst(total, true, rate)
        expect(s.taxable + s.cgst + s.sgst + s.igst).toBe(total)
      }
    }
  })
  it('adds the tax to the fee to make the total', () => {
    expect(feeTotalPaise('1000', 18)).toBe(118000)
    expect(feeTotalPaise('1000', 5)).toBe(105000)
    expect(feeTotalPaise('700', 0)).toBe(70000)
    expect(feeTotalPaise('1.69', 18)).toBe(199) // 1.9942 rounds to 1.99
    expect(feeTotalPaise('211.86', 18)).toBe(24999) // 249.9948 rounds to 249.99
    expect(feeTotalPaise('211.87', 18)).toBe(25001)
    expect(feeTotalPaise('0.5', 18)).toBe(59)
    expect(feeTotalPaise('', 18)).toBe(0)
    expect(feeTotalPaise('abc', 18)).toBeNull()
    expect(feeTotalPaise('100', 2.5)).toBe(10250)
  })
  it('writes a rate for a label', () => {
    expect(percentLabel(18)).toBe('18')
    expect(percentLabel(2.5)).toBe('2.5')
    expect(percentLabel(5.0)).toBe('5')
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
