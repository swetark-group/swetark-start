import { describe, expect, it } from 'vitest'
import { fitSize } from './CertificateCanvas'

describe('fitSize', () => {
  it('leaves short course names alone and shrinks long ones', () => {
    expect(fitSize(2.6, 'Global Professional Foundation Programme')).toBe(2.6)
    expect(fitSize(2.6, 'GIFT City & IFSC Understanding India’s Global Financial Ecosystem')).toBeCloseTo(
      2.08,
    )
  })
})
