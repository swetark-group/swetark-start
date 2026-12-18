import { describe, expect, it } from 'vitest'
import { describeTrend, MIN_FORECAST_MONTHS, monthLabel, straightLineForecast } from './forecast'

const mk = (vals: number[], start = '2026-01-01') =>
  vals.map((value, i) => {
    const d = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)) - 1 + i, 1))
    return { monthStart: d.toISOString().slice(0, 10), value }
  })

describe('straightLineForecast', () => {
  it('refuses to estimate with too little history', () => {
    const r = straightLineForecast(mk([1, 2, 3, 4, 5]), 3)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain(`at least ${MIN_FORECAST_MONTHS}`)
  })
  it('extends a perfect straight line', () => {
    const r = straightLineForecast(mk([10, 20, 30, 40, 50, 60]), 3)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.slope).toBeCloseTo(10)
      expect(r.estimates.map((e) => e.value)).toEqual([70, 80, 90])
      expect(r.estimates.map((e) => e.monthStart)).toEqual(['2026-07-01', '2026-08-01', '2026-09-01'])
    }
  })
  it('rolls over the year end', () => {
    const r = straightLineForecast(mk([5, 5, 5, 5, 5, 5], '2026-07-01'), 2)
    if (r.ok) expect(r.estimates.map((e) => e.monthStart)).toEqual(['2027-01-01', '2027-02-01'])
  })
  it('never estimates below zero', () => {
    const r = straightLineForecast(mk([60, 50, 40, 30, 20, 10]), 3)
    if (r.ok) expect(r.estimates.map((e) => e.value)).toEqual([0, 0, 0])
  })
  it('gives a flat line for constant history', () => {
    const r = straightLineForecast(mk([4, 4, 4, 4, 4, 4]), 2)
    if (r.ok) {
      expect(r.estimates.map((e) => e.value)).toEqual([4, 4])
      expect(describeTrend(r.slope)).toContain('flat')
    }
  })
})
describe('labels', () => {
  it('describes the trend and formats months', () => {
    expect(describeTrend(2.34)).toBe('The line rises by about 2.3 a month.')
    expect(describeTrend(-1)).toBe('The line falls by about 1 a month.')
    expect(monthLabel('2026-03-01')).toBe('Mar 2026')
  })
})
