import { requireSupabase } from '@/lib/supabase'

export type PaymentMethod = 'bank_transfer' | 'cash' | 'cheque' | 'other'
export const METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  cheque: 'Cheque',
  other: 'Other',
}

export async function listInvoices() {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .select(
      'id, invoice_number, organisation_id, participant_id, currency, total_amount, status, due_on, issued_at, void_reason',
    )
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}
export type Invoice = Awaited<ReturnType<typeof listInvoices>>[number]

export async function listInvoiceLines(invoiceId: string) {
  const { data, error } = await requireSupabase()
    .from('invoice_lines')
    .select('id, description, quantity, unit_amount')
    .eq('invoice_id', invoiceId)
  if (error) throw error
  return data
}
export async function listPayments() {
  const { data, error } = await requireSupabase()
    .from('payments')
    .select(
      'id, invoice_id, amount, method, reference, received_on, reversed_at, reverse_reason, reconciled_at',
    )
    .order('recorded_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}
export async function createInvoice(i: {
  organisation_id: string
  participant_id: string
  currency: string
  due_on: string
  lines: { description: string; quantity: number; unit_amount: number }[]
}) {
  const { error } = await requireSupabase().rpc('create_invoice', {
    p_organisation_id: i.organisation_id,
    p_participant_id: (i.participant_id || null) as string,
    p_enrolment_id: null as unknown as string,
    p_currency: i.currency,
    p_due_on: (i.due_on || null) as string,
    p_lines: i.lines,
  })
  if (error) throw error
}
export async function issueInvoice(id: string) {
  const { error } = await requireSupabase().rpc('issue_invoice', { p_invoice_id: id })
  if (error) throw error
}
export async function voidInvoice(id: string, reason: string) {
  const { error } = await requireSupabase().rpc('void_invoice', { p_invoice_id: id, p_reason: reason })
  if (error) throw error
}
export async function recordPayment(i: {
  invoice_id: string
  amount: number
  method: PaymentMethod
  reference: string
  received_on: string
}) {
  const { error } = await requireSupabase().rpc('record_payment', {
    p_invoice_id: i.invoice_id,
    p_amount: i.amount,
    p_method: i.method,
    p_reference: i.reference,
    p_received_on: i.received_on,
  })
  if (error) throw error
}
export async function reversePayment(id: string, reason: string) {
  const { error } = await requireSupabase().rpc('reverse_payment', { p_payment_id: id, p_reason: reason })
  if (error) throw error
}
export async function reconcilePayment(id: string) {
  const { error } = await requireSupabase().rpc('reconcile_payment', { p_payment_id: id })
  if (error) throw error
}
export async function receivablesSummary() {
  const { data, error } = await requireSupabase().rpc('receivables_summary')
  if (error) throw error
  return data ?? []
}
export async function listMembers(organisationId: string) {
  const { data, error } = await requireSupabase()
    .from('organisation_memberships')
    .select('user_id')
    .eq('organisation_id', organisationId)
    .eq('status', 'active')
  if (error) throw error
  return data
}
