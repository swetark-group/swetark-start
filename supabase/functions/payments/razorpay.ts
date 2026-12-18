// The ONLY place that knows Razorpay (proposed design PD-13.15). To change payment provider later, write a new adapter with the same
// small surface (create an order, check a browser confirmation, check a webhook, read a payment) and add its keys; the database
// tables, the Pay now button and the way a payment is recorded on an invoice do not change.
// Pure functions only (WebCrypto and fetch), so they run the same in the Edge runtime and in the unit tests.

const API = 'https://api.razorpay.com/v1'

const enc = new TextEncoder()

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Compare two hex strings without stopping at the first difference. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** The signature Razorpay Checkout gives the browser: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
export async function verifyCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
) {
  if (!orderId || !paymentId || !signature) return false
  return safeEqual(await hmacHex(keySecret, `${orderId}|${paymentId}`), signature.toLowerCase())
}

/** The X-Razorpay-Signature header of a webhook: HMAC-SHA256 of the raw body with the webhook secret. */
export async function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string) {
  if (!rawBody || !signature) return false
  return safeEqual(await hmacHex(webhookSecret, rawBody), signature.toLowerCase())
}

export type WebhookEvent =
  | { kind: 'paid'; orderId: string; paymentId: string; amountMinor: number }
  | { kind: 'failed'; orderId: string; message: string }
  | { kind: 'ignore' }

type Entity = { id?: string; order_id?: string; amount?: number; status?: string; error_description?: string }

/** Turn a Razorpay webhook body into what we care about. Unknown events are ignored. */
export function parseWebhook(body: unknown): WebhookEvent {
  const b = body as {
    event?: string
    payload?: { payment?: { entity?: Entity }; order?: { entity?: Entity } }
  } | null
  const event = b?.event
  const pay = b?.payload?.payment?.entity
  const order = b?.payload?.order?.entity
  if (event === 'payment.captured' || event === 'order.paid') {
    const orderId = pay?.order_id ?? order?.id
    const amount = pay?.amount
    if (!orderId || !pay?.id || typeof amount !== 'number') return { kind: 'ignore' }
    return { kind: 'paid', orderId, paymentId: pay.id, amountMinor: amount }
  }
  if (event === 'payment.failed') {
    if (!pay?.order_id) return { kind: 'ignore' }
    return {
      kind: 'failed',
      orderId: pay.order_id,
      message: (pay.error_description ?? 'The payment failed.').slice(0, 300),
    }
  }
  return { kind: 'ignore' }
}

const basic = (keyId: string, keySecret: string) => `Basic ${btoa(`${keyId}:${keySecret}`)}`

export async function createOrder(i: {
  keyId: string
  keySecret: string
  amountMinor: number
  currency: string
  receipt: string
  notes: Record<string, string>
}): Promise<{ id: string }> {
  const res = await fetch(`${API}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basic(i.keyId, i.keySecret) },
    body: JSON.stringify({
      amount: i.amountMinor,
      currency: i.currency,
      receipt: i.receipt.slice(0, 40),
      notes: i.notes,
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { description?: string } }
  if (!res.ok || !data.id)
    throw new Error(data.error?.description ?? `Razorpay refused the order (${res.status})`)
  return { id: data.id }
}

export async function fetchPayment(keyId: string, keySecret: string, paymentId: string) {
  const res = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: basic(keyId, keySecret) },
  })
  const data = (await res.json().catch(() => ({}))) as Entity & {
    currency?: string
    error?: { description?: string }
  }
  if (!res.ok || !data.id)
    throw new Error(data.error?.description ?? `Razorpay could not find the payment (${res.status})`)
  return data
}

/** A payment can be 'authorized' until captured; money only moves on capture. */
export async function capturePayment(
  keyId: string,
  keySecret: string,
  paymentId: string,
  amountMinor: number,
  currency: string,
) {
  const res = await fetch(`${API}/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: basic(keyId, keySecret) },
    body: JSON.stringify({ amount: amountMinor, currency }),
  })
  const data = (await res.json().catch(() => ({}))) as Entity & { error?: { description?: string } }
  if (!res.ok)
    throw new Error(data.error?.description ?? `Razorpay could not capture the payment (${res.status})`)
  return data
}
