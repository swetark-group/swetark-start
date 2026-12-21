import { describe, expect, it } from 'vitest'
import { choicePercent, feeProblem, initialTaxChoice } from './fee'

const rates = [
  { id: 'r18', name: 'GST 18', percent: 18 },
  { id: 'r5', name: 'GST 5', percent: 5 },
]

describe('feeProblem', () => {
  it('accepts a blank value (no change), zero and normal fees', () => {
    expect(feeProblem('')).toBeNull()
    expect(feeProblem('  ')).toBeNull()
    expect(feeProblem('0')).toBeNull()
    expect(feeProblem('2')).toBeNull()
    expect(feeProblem('1180.50')).toBeNull()
    expect(feeProblem('1000000')).toBeNull()
    expect(feeProblem('1000', 18)).toBeNull()
  })
  it('refuses what the database refuses', () => {
    expect(feeProblem('abc')).not.toBeNull()
    expect(feeProblem('-5')).not.toBeNull()
    expect(feeProblem('0.5')).not.toBeNull()
    expect(feeProblem('1.234')).not.toBeNull()
    expect(feeProblem('1000001')).not.toBeNull()
  })
  it('judges the total (fee plus tax), not the fee alone', () => {
    expect(feeProblem('0.9')).not.toBeNull() // 0.90 is under 1 rupee
    expect(feeProblem('0.9', 18)).toBeNull() // 0.90 + 18% = 1.06
    expect(feeProblem('900000', 18)).not.toBeNull() // 10,62,000 is over the limit
    expect(feeProblem('900000', 5)).toBeNull() // 9,45,000
  })
})

describe('tax choice', () => {
  it('keeps the rate a fee was saved with while it is still a saved rate', () => {
    expect(initialTaxChoice({ tax_rate_id: 'r5', tax_percent: 5 }, rates)).toBe('r5')
  })
  it('falls back to a saved rate of the same percent, else none', () => {
    expect(initialTaxChoice({ tax_rate_id: null, tax_percent: 18 }, rates)).toBe('r18')
    expect(initialTaxChoice({ tax_rate_id: 'gone', tax_percent: 12 }, rates)).toBe('')
    expect(initialTaxChoice({ tax_rate_id: null, tax_percent: 0 }, rates)).toBe('')
    expect(initialTaxChoice(undefined, rates)).toBe('')
  })
  it('reads the percent of a choice', () => {
    expect(choicePercent('r5', rates)).toBe(5)
    expect(choicePercent('', rates)).toBe(0)
  })
})
