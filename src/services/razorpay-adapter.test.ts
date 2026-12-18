import { describe, expect, it } from 'vitest'
import {
  hmacHex,
  parseWebhook,
  safeEqual,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from '../../supabase/functions/payments/razorpay'

describe('razorpay adapter', () => {
  it('computes a known HMAC-SHA256 (RFC 4231 test case 2)', async () => {
    expect(await hmacHex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })

  it('verifies a checkout signature and rejects a wrong one', async () => {
    const sig = await hmacHex('secret', 'order_1|pay_1')
    expect(await verifyCheckoutSignature('order_1', 'pay_1', sig, 'secret')).toBe(true)
    expect(await verifyCheckoutSignature('order_1', 'pay_2', sig, 'secret')).toBe(false)
    expect(await verifyCheckoutSignature('order_1', 'pay_1', sig, 'other')).toBe(false)
    expect(await verifyCheckoutSignature('order_1', 'pay_1', '', 'secret')).toBe(false)
  })

  it('verifies a webhook signature over the raw body', async () => {
    const raw = '{"event":"payment.captured"}'
    const sig = await hmacHex('whsec', raw)
    expect(await verifyWebhookSignature(raw, sig, 'whsec')).toBe(true)
    expect(await verifyWebhookSignature(raw + ' ', sig, 'whsec')).toBe(false)
  })

  it('compares in a length-safe way', () => {
    expect(safeEqual('ab', 'ab')).toBe(true)
    expect(safeEqual('ab', 'abc')).toBe(false)
    expect(safeEqual('ab', 'ac')).toBe(false)
  })

  it('reads a captured payment and a failed payment, and ignores the rest', () => {
    expect(
      parseWebhook({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 100000 } } },
      }),
    ).toEqual({ kind: 'paid', orderId: 'order_1', paymentId: 'pay_1', amountMinor: 100000 })
    expect(
      parseWebhook({
        event: 'payment.failed',
        payload: { payment: { entity: { id: 'pay_2', order_id: 'order_2', error_description: 'Declined' } } },
      }),
    ).toEqual({ kind: 'failed', orderId: 'order_2', message: 'Declined' })
    expect(parseWebhook({ event: 'refund.created', payload: {} })).toEqual({ kind: 'ignore' })
    expect(
      parseWebhook({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_3' } } } }),
    ).toEqual({ kind: 'ignore' })
    expect(parseWebhook(null)).toEqual({ kind: 'ignore' })
  })
})
