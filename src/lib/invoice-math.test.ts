import { describe, expect, it } from 'vitest'
import { computeInvoiceTotals } from './invoice-math'

describe('computeInvoiceTotals', () => {
  const fee = [{ quantity: 1, unit_amount: 2500 }]
  it('adds tax with no discount', () => {
    const t = computeInvoiceTotals(fee, null, 5)
    expect(t).toMatchObject({ subtotal: 2500, discountAmount: 0, tax: 125, total: 2625 })
  })
  it('takes a percentage discount off before tax', () => {
    const t = computeInvoiceTotals(fee, { type: 'percent', value: 10 }, 10)
    expect(t).toMatchObject({ subtotal: 2500, discountAmount: 250, taxable: 2250, tax: 225, total: 2475 })
  })
  it('takes a fixed discount off before tax', () => {
    const t = computeInvoiceTotals([{ quantity: 1, unit_amount: 1000 }], { type: 'amount', value: 100 }, null)
    expect(t).toMatchObject({ discountAmount: 100, tax: 0, total: 900 })
  })
  it('never discounts below zero', () => {
    const t = computeInvoiceTotals(fee, { type: 'amount', value: 9999 }, 18)
    expect(t).toMatchObject({ discountAmount: 2500, tax: 0, total: 0 })
  })
  it('sums several lines', () => {
    const t = computeInvoiceTotals(
      [
        { quantity: 1, unit_amount: 1000 },
        { quantity: 2, unit_amount: 250.5 },
      ],
      null,
      10,
    )
    expect(t).toMatchObject({ subtotal: 1501, tax: 150.1, total: 1651.1 })
  })
})
