// STDP online payments of issued invoices (M13). Proposed design PD-13.15. Razorpay first; provider code lives in ./razorpay.ts.
// Two kinds of caller, told apart by the header x-razorpay-signature:
//   * Razorpay's webhook (signed with the webhook secret): marks an attempt paid or failed. This is how a payment is still recorded
//     if the person closes the browser after paying.
//   * a signed-in person (verify_jwt is off for the webhook, so this function checks the sign-in itself): actions
//       status  -> is the provider configured on the server, and is online payment switched on
//       begin   -> start paying the outstanding balance of THEIR OWN issued invoice (the database decides)
//       confirm -> after Razorpay Checkout: check the signed confirmation AND ask Razorpay for the payment before anything is recorded
// A payment is recorded on the invoice only by the database function online_payment_confirm, which only the service role may call.
// Secrets (set by the Project Authority in the Supabase dashboard, never in chat or in code): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,
// RAZORPAY_WEBHOOK_SECRET. Without them this function says online payment is not set up and does nothing else. No secret is returned.
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  capturePayment,
  createOrder,
  fetchPayment,
  parseWebhook,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from './razorpay.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const keyId = Deno.env.get('RAZORPAY_KEY_ID') ?? ''
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? ''
  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? ''
  const configured = keyId !== '' && keySecret !== ''

  // ---- Razorpay webhook
  const webhookSig = req.headers.get('x-razorpay-signature')
  if (webhookSig) {
    if (webhookSecret === '') return json({ error: 'Online payment is not set up yet' }, 503)
    const raw = await req.text()
    if (!(await verifyWebhookSignature(raw, webhookSig, webhookSecret)))
      return json({ error: 'Bad signature' }, 401)
    let event
    try {
      event = parseWebhook(JSON.parse(raw))
    } catch {
      return json({ ok: true })
    }
    if (event.kind === 'paid') {
      const { error } = await admin.rpc('online_payment_confirm', {
        p_order_id: event.orderId,
        p_provider_payment_id: event.paymentId,
        p_amount_minor: event.amountMinor,
      })
      // an order we do not know (P0002) is not ours: acknowledge so Razorpay stops retrying; anything else is retried
      if (error && error.code !== 'P0002') return json({ error: 'Could not record the payment yet' }, 500)
    } else if (event.kind === 'failed') {
      await admin.rpc('online_payment_failed', { p_order_id: event.orderId, p_message: event.message })
    }
    return json({ ok: true })
  }

  // ---- a signed-in person
  const auth = req.headers.get('Authorization')
  if (!auth) return json({ error: 'Sign in first' }, 401)
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data: u } = await asCaller.auth.getUser()
  if (!u.user) return json({ error: 'Sign in first' }, 401)
  const body = await req.json().catch(() => ({}))

  if (body.action === 'status') {
    const { data: enabled } = await asCaller.rpc('online_payments_enabled')
    return json({ configured, enabled: enabled === true })
  }

  if (!configured)
    return json(
      { error: 'Online payment is not set up yet. Please pay another way or contact the finance team.' },
      503,
    )

  if (body.action === 'begin') {
    if (typeof body.invoice_id !== 'string') return json({ error: 'Choose an invoice' }, 400)
    const { data, error } = await asCaller.rpc('begin_online_payment', { p_invoice: body.invoice_id })
    if (error) return json({ error: error.message }, error.code === '42501' ? 403 : 400)
    const row = data?.[0]
    if (!row) return json({ error: 'Could not start the payment' }, 400)
    let orderId: string | null = row.provider_order_id
    if (!orderId) {
      try {
        const order = await createOrder({
          keyId,
          keySecret,
          amountMinor: Number(row.amount_minor),
          currency: row.currency,
          receipt: row.online_payment_id,
          notes: { online_payment_id: row.online_payment_id, invoice_number: row.invoice_number ?? '' },
        })
        orderId = order.id
        const { error: setErr } = await admin.rpc('online_payment_set_order', {
          p_id: row.online_payment_id,
          p_order_id: orderId,
        })
        if (setErr) throw setErr
      } catch (e) {
        return json({ error: e instanceof Error ? e.message : 'Could not start the payment' }, 502)
      }
    }
    // keyId is the public Razorpay key id (it is meant for the browser); the secret never leaves this function
    return json({
      key_id: keyId,
      order_id: orderId,
      online_payment_id: row.online_payment_id,
      amount_minor: Number(row.amount_minor),
      currency: row.currency,
      invoice_number: row.invoice_number,
    })
  }

  if (body.action === 'confirm') {
    const { order_id: orderId, payment_id: paymentId, signature } = body as Record<string, string>
    if (typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') {
      return json({ error: 'Missing payment details' }, 400)
    }
    // the attempt must be the caller's own (row-level security hides anyone else's)
    const { data: mine } = await asCaller
      .from('online_payments')
      .select('id')
      .eq('provider_order_id', orderId)
      .maybeSingle()
    if (!mine) return json({ error: 'Payment attempt not found' }, 404)
    if (!(await verifyCheckoutSignature(orderId, paymentId, signature, keySecret))) {
      return json({ error: 'The payment confirmation could not be verified' }, 400)
    }
    try {
      let pay = await fetchPayment(keyId, keySecret, paymentId)
      if (pay.order_id !== orderId) return json({ error: 'The payment does not belong to this order' }, 400)
      if (pay.status === 'authorized') {
        pay = await capturePayment(
          keyId,
          keySecret,
          paymentId,
          Number(pay.amount),
          String((pay as { currency?: string }).currency ?? 'INR'),
        )
      }
      if (pay.status !== 'captured')
        return json({ error: `The payment is ${pay.status ?? 'not complete'}` }, 409)
      const { data, error } = await admin.rpc('online_payment_confirm', {
        p_order_id: orderId,
        p_provider_payment_id: paymentId,
        p_amount_minor: Number(pay.amount),
      })
      if (error)
        return json(
          {
            error:
              'The payment was received but could not be recorded yet. It will be recorded automatically.',
          },
          500,
        )
      return json({ result: (data as { status?: string } | null)?.status ?? 'paid' })
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'Could not confirm the payment' }, 502)
    }
  }

  return json({ error: 'Unknown action' }, 400)
})
