import { describe, expect, it } from 'vitest'
import { defaultFormulaPeriod, formatFormulaResult } from './kpi-formula-format'

describe('formatFormulaResult', () => {
  it('says so when the formula divides by zero', () => {
    expect(formatFormulaResult(null, true)).toBe('Not defined (divides by zero)')
  })
  it('shows percentages and plain numbers', () => {
    expect(formatFormulaResult(40, true)).toBe('40%')
    expect(formatFormulaResult(33.333, true)).toBe('33.33%')
    expect(formatFormulaResult(12, false)).toBe('12')
    expect(formatFormulaResult(0, true)).toBe('0%')
  })
})

describe('defaultFormulaPeriod', () => {
  it('runs from the start of the year to today', () => {
    expect(defaultFormulaPeriod(new Date(2026, 11, 18))).toEqual({ start: '2026-01-01', end: '2026-12-18' })
  })
})
