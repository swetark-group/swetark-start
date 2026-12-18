import { describe, expect, it } from 'vitest'
import { defaultRevenuePeriod, totalsByCurrency } from './revenue-totals'

const row = (currency: string, basis: number, before: number, inPeriod: number, deferred: number) => ({
  currency,
  basis,
  recognised_before: before,
  recognised_in_period: inPeriod,
  deferred_at_end: deferred,
})

describe('totalsByCurrency', () => {
  it('adds per currency without mixing', () => {
    const t = totalsByCurrency([
      row('INR', 100, 0, 40, 60),
      row('USD', 10, 0, 10, 0),
      row('INR', 50, 10, 20, 20),
    ])
    expect(t).toEqual([
      { currency: 'INR', basis: 150, before: 10, inPeriod: 60, deferred: 80 },
      { currency: 'USD', basis: 10, before: 0, inPeriod: 10, deferred: 0 },
    ])
  })
  it('does not drift on decimals', () => {
    const t = totalsByCurrency([row('INR', 0.1, 0, 0.1, 0), row('INR', 0.2, 0, 0.2, 0)])
    expect(t[0]?.inPeriod).toBe(0.3)
  })
  it('is empty for no rows', () => {
    expect(totalsByCurrency([])).toEqual([])
  })
})
describe('defaultRevenuePeriod', () => {
  it('is the calendar month', () => {
    expect(defaultRevenuePeriod(new Date(2026, 1, 10))).toEqual({ start: '2026-02-01', end: '2026-02-28' })
    expect(defaultRevenuePeriod(new Date(2028, 1, 10))).toEqual({ start: '2028-02-01', end: '2028-02-29' })
  })
})
