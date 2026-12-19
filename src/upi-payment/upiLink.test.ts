import { describe, expect, it } from 'vitest'
import { buildUpiLink, isValidUtr } from './upiLink'

describe('UPI trial link and UTR', () => {
  it('builds the payment link with exact amount and order id', () => {
    const link = buildUpiLink({
      pa: 'shop@bank',
      pn: 'Swetark Group',
      amountPaise: 118000,
      orderRef: 'UPI000007',
    })
    expect(link.startsWith('upi://pay?')).toBe(true)
    const q = new URLSearchParams(link.slice('upi://pay?'.length))
    expect(q.get('pa')).toBe('shop@bank')
    expect(q.get('pn')).toBe('Swetark Group')
    expect(q.get('am')).toBe('1180.00')
    expect(q.get('cu')).toBe('INR')
    expect(q.get('tn')).toBe('UPI000007')
  })
  it('accepts only exactly 12 digits', () => {
    expect(isValidUtr('123456789012')).toBe(true)
    expect(isValidUtr('12345678901')).toBe(false)
    expect(isValidUtr('1234567890123')).toBe(false)
    expect(isValidUtr('12345678901a')).toBe(false)
    expect(isValidUtr(' 23456789012')).toBe(false)
  })
})
