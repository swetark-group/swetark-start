import { describe, expect, it } from 'vitest'
import { pageBreaks } from './dom-pdf'

describe('pageBreaks', () => {
  it('keeps a short document on one page', () => {
    expect(pageBreaks([0, 50], 90, 100)).toEqual([0])
  })
  it('cuts at the top of the last block that fits', () => {
    expect(pageBreaks([0, 40, 90, 130, 180], 230, 100)).toEqual([0, 90, 180])
  })
  it('cuts at the page edge when one block is taller than a page', () => {
    expect(pageBreaks([0], 250, 100)).toEqual([0, 100, 200])
  })
})
