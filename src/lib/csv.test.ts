import { describe, expect, it } from 'vitest'
import { toCsv } from './csv'

describe('toCsv', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv([['a,b', 'say "hi"', 'x\ny']])).toBe('"a,b","say ""hi""","x\ny"')
  })
  it('keeps numbers and blanks', () => {
    expect(toCsv([[1, null, undefined, 'ok']])).toBe('1,,,ok')
  })
  it('defuses spreadsheet formulas in text', () => {
    expect(toCsv([['=SUM(A1)', '+1', '-1', '@x']])).toBe("'=SUM(A1),'+1,'-1,'@x")
  })
  it('does not alter negative numbers', () => {
    expect(toCsv([[-5]])).toBe('-5')
  })
})
