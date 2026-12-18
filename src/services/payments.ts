import { FunctionsHttpError } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'

/** Online payment of issued invoices (proposed design PD-13.15). Only the server knows the provider; this file talks to it. */

type Begin = {
  key_id: string
  order_id: string
  online_payment_id: string
  amount_minor: number
  currency: string
  invoice_number: string | null
}

type CheckoutResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
type RazorpayCtor = new (options: Record<string, unknown>) => {
  open: () => void
  on: (e: string, f: () => void) => void
}

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke<T>('payments', { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const b = (await error.context.json()) as { error?: string }
        if (b.error) throw new Error(b.error)
      } catch (e) {
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e
      }
    }
    throw new Error('Online payment is not available right now.')
  }
  return data as T
}

export async function onlinePaymentsEnabled(): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('online_payments_enabled')
  if (error) throw error
  return data === true
}

export async function setOnlinePaymentsEnabled(enabled: boolean) {
  const { error } = await requireSupabase().rpc('set_online_payments_enabled', { p_enabled: enabled })
  if (error) throw error
}

/** Is the provider set up on the server (keys present)? Never returns a key. */
export async function onlinePaymentsConfigured(): Promise<boolean> {
  const r = await call<{ configured: boolean }>({ action: 'status' })
  return r.configured === true
}

export async function listOnlinePayments() {
  const { data, error } = await requireSupabase()
    .from('online_payments')
    .select(
      'id, status, amount, currency, provider, review_note, failure_message, created_at, paid_at, invoices(invoice_number)',
    )
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return data
}

function loadCheckout(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor }
  if (w.Razorpay) return Promise.resolve(w.Razorpay)
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    s.onload = () =>
      w.Razorpay ? resolve(w.Razorpay) : reject(new Error('The payment window could not be loaded.'))
    s.onerror = () =>
      reject(new Error('The payment window could not be loaded. Check your connection and try again.'))
    document.head.appendChild(s)
  })
}

/** Open the payment window for an invoice. Resolves 'paid' after the server has recorded the payment, 'closed' if the window was closed. */
export async function payInvoiceOnline(invoiceId: string): Promise<'paid' | 'closed'> {
  const begin = await call<Begin>({ action: 'begin', invoice_id: invoiceId })
  const Razorpay = await loadCheckout()
  return new Promise((resolve, reject) => {
    const rz = new Razorpay({
      key: begin.key_id,
      order_id: begin.order_id,
      amount: begin.amount_minor,
      currency: begin.currency,
      name: 'Swetark Talent Development Programme',
      description: begin.invoice_number ? `Invoice ${begin.invoice_number}` : 'Invoice payment',
      handler: (r: CheckoutResponse) => {
        call({
          action: 'confirm',
          order_id: r.razorpay_order_id,
          payment_id: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        }).then(() => resolve('paid'), reject)
      },
      modal: { ondismiss: () => resolve('closed') },
    })
    rz.open()
  })
}
