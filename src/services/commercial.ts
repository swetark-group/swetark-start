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
      'id, invoice_number, organisation_id, participant_id, currency, total_amount, subtotal, tax_name, tax_percent, tax_amount, tax_rate_id, discount_type, discount_value, discount_reason, discount_amount, status, due_on, issued_at, void_reason',
    )
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}

/** The signed-in person's own invoices: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyInvoices(userId: string) {
  const { data, error } = await requireSupabase()
    .from('invoices')
    .select(
      'id, invoice_number, organisation_id, participant_id, currency, total_amount, subtotal, tax_name, tax_percent, tax_amount, tax_rate_id, discount_type, discount_value, discount_reason, discount_amount, status, due_on, issued_at, void_reason',
    )
    .eq('participant_id', userId)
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
      'id, invoice_id, amount, method, provider, reference, received_on, reversed_at, reverse_reason, reconciled_at',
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

// ---- fees, tax, quotations, credit notes, refunds (proposed designs PD-13.1 to PD-13.5; no prices are built in)
export async function listFees() {
  const { data, error } = await requireSupabase()
    .from('programme_fees')
    .select(
      'id, organisation_id, programme_id, currency, amount, tax_rate_id, tax_name, tax_percent, total_amount',
    )
    .eq('status', 'active')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
/** Saves the fee (without tax) with its tax rate (none when not given); the database works out the total and the UPI price. */
export async function setFee(i: {
  org: string
  programme: string
  currency: string
  amount: number
  taxRateId?: string | null
}) {
  const { error } = await requireSupabase().rpc('set_programme_fee', {
    p_org: i.org,
    p_programme: i.programme,
    p_currency: i.currency,
    p_amount: i.amount,
    p_tax_rate: i.taxRateId || undefined,
  })
  if (error) throw error
}
export async function retireFee(id: string) {
  const { error } = await requireSupabase().rpc('retire_programme_fee', { p_fee_id: id })
  if (error) throw error
}
export async function listTaxRates() {
  const { data, error } = await requireSupabase()
    .from('tax_rates')
    .select('id, organisation_id, name, percent')
    .eq('status', 'active')
    .order('name')
  if (error) throw error
  return data
}
export async function setTaxRate(org: string | null, name: string, percent: number) {
  const { error } = await requireSupabase().rpc('set_tax_rate', {
    p_org: org as string,
    p_name: name,
    p_percent: percent,
  })
  if (error) throw error
}
export async function retireTaxRate(id: string) {
  const { error } = await requireSupabase().rpc('retire_tax_rate', { p_rate_id: id })
  if (error) throw error
}
export async function setInvoiceTax(invoiceId: string, rateId: string | null) {
  const { error } = await requireSupabase().rpc('set_invoice_tax', {
    p_invoice_id: invoiceId,
    p_rate_id: rateId as string,
  })
  if (error) throw error
}
export async function setInvoiceDiscount(
  invoiceId: string,
  type: 'percent' | 'amount' | null,
  value: number | null,
  reason: string | null,
) {
  const { error } = await requireSupabase().rpc('set_invoice_discount', {
    p_invoice_id: invoiceId,
    p_type: type as string,
    p_value: value as number,
    p_reason: reason as string,
  })
  if (error) throw error
}

export async function draftInvoiceForEnrolment(enrolmentId: string) {
  const { error } = await requireSupabase().rpc('draft_invoice_for_enrolment', {
    p_enrolment_id: enrolmentId,
  })
  if (error) throw error
}

export async function createInvoiceFromEnrolment(
  enrolmentId: string,
  dueOn: string | null,
  taxRateId: string | null,
) {
  const { error } = await requireSupabase().rpc('create_invoice_from_enrolment', {
    p_enrolment_id: enrolmentId,
    p_due_on: dueOn as string,
    p_tax_rate_id: taxRateId as string,
  })
  if (error) throw error
}

export async function listQuotations() {
  const { data, error } = await requireSupabase()
    .from('quotations')
    .select(
      'id, quotation_number, organisation_id, participant_id, currency, valid_until, status, invoice_id, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}

/** The signed-in person's own quotations: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyQuotations(userId: string) {
  const { data, error } = await requireSupabase()
    .from('quotations')
    .select(
      'id, quotation_number, organisation_id, participant_id, currency, valid_until, status, invoice_id, created_at',
    )
    .eq('participant_id', userId)
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}
export async function listQuotationLines(id: string) {
  const { data, error } = await requireSupabase()
    .from('quotation_lines')
    .select('id, description, quantity, unit_amount')
    .eq('quotation_id', id)
  if (error) throw error
  return data
}
export async function createQuotation(i: {
  org: string
  participant: string
  currency: string
  validUntil: string | null
  taxRate: string | null
  lines: { description: string; quantity: number; unit_amount: number }[]
}) {
  const { error } = await requireSupabase().rpc('create_quotation', {
    p_org: i.org,
    p_participant: i.participant,
    p_currency: i.currency,
    p_valid_until: i.validUntil as string,
    p_tax_rate: i.taxRate as string,
    p_lines: i.lines,
  })
  if (error) throw error
}
export async function sendQuotation(id: string) {
  const { error } = await requireSupabase().rpc('send_quotation', { p_quotation_id: id })
  if (error) throw error
}
export async function decideQuotation(id: string, accept: boolean) {
  const { error } = await requireSupabase().rpc('decide_quotation', { p_quotation_id: id, p_accept: accept })
  if (error) throw error
}
export async function convertQuotation(id: string, dueOn: string | null) {
  const { error } = await requireSupabase().rpc('convert_quotation', {
    p_quotation_id: id,
    p_due_on: dueOn as string,
  })
  if (error) throw error
}

export async function listCreditNotes() {
  const { data, error } = await requireSupabase()
    .from('credit_notes')
    .select(
      'id, credit_number, invoice_id, organisation_id, amount, reason, status, requested_at, decision_note',
    )
    .order('requested_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}
export async function requestCreditNote(invoiceId: string, amount: number, reason: string) {
  const { error } = await requireSupabase().rpc('request_credit_note', {
    p_invoice_id: invoiceId,
    p_amount: amount,
    p_reason: reason,
  })
  if (error) throw error
}
export async function decideCreditNote(id: string, approve: boolean, note: string | null) {
  const { error } = await requireSupabase().rpc('decide_credit_note', {
    p_credit_id: id,
    p_approve: approve,
    p_note: note as string,
  })
  if (error) throw error
}
export async function listRefunds() {
  const { data, error } = await requireSupabase()
    .from('refunds')
    .select(
      'id, payment_id, invoice_id, organisation_id, amount, method, reference, reason, status, requested_at, decision_note',
    )
    .order('requested_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}
export async function requestRefund(i: {
  paymentId: string
  amount: number
  method: PaymentMethod
  reference: string | null
  reason: string
}) {
  const { error } = await requireSupabase().rpc('request_refund', {
    p_payment_id: i.paymentId,
    p_amount: i.amount,
    p_method: i.method,
    p_reference: i.reference as string,
    p_reason: i.reason,
  })
  if (error) throw error
}
export async function decideRefund(id: string, approve: boolean, note: string | null) {
  const { error } = await requireSupabase().rpc('decide_refund', {
    p_refund_id: id,
    p_approve: approve,
    p_note: note as string,
  })
  if (error) throw error
}

// ---- subscriptions (manual billing) and revenue recognition (proposed designs PD-13.11, PD-13.12)
export async function listSubscriptions() {
  const { data, error } = await requireSupabase()
    .from('subscriptions')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}
export async function createSubscription(i: {
  organisationId: string
  participantId: string | null
  description: string
  currency: string
  amount: number
  periodMonths: number
  startsOn: string
  endsOn: string | null
}) {
  const { error } = await requireSupabase().rpc('create_subscription', {
    p_org: i.organisationId,
    p_participant: i.participantId as string,
    p_description: i.description,
    p_currency: i.currency,
    p_amount: i.amount,
    p_period_months: i.periodMonths,
    p_starts_on: i.startsOn,
    p_ends_on: i.endsOn as string,
  })
  if (error) throw error
}
export async function cancelSubscription(id: string, reason: string) {
  const { error } = await requireSupabase().rpc('cancel_subscription', {
    p_subscription: id,
    p_reason: reason,
  })
  if (error) throw error
}
export async function setSubscriptionAutoInvoice(id: string, enabled: boolean, dueDays: number | null) {
  const { error } = await requireSupabase().rpc('set_subscription_auto_invoice', {
    p_subscription: id,
    p_enabled: enabled,
    p_due_days: dueDays as number,
  })
  if (error) throw error
}
export async function subscriptionPeriods(id: string) {
  const { data, error } = await requireSupabase().rpc('subscription_periods', { p_subscription: id })
  if (error) throw error
  return data ?? []
}
export async function createSubscriptionInvoice(id: string, periodStart: string, dueOn: string) {
  const { error } = await requireSupabase().rpc('create_subscription_invoice', {
    p_subscription: id,
    p_period_start: periodStart,
    p_due_on: dueOn,
  })
  if (error) throw error
}
export async function setRevenueSchedule(invoiceId: string, start: string, end: string) {
  const { error } = await requireSupabase().rpc('set_revenue_schedule', {
    p_invoice: invoiceId,
    p_start: start,
    p_end: end,
  })
  if (error) throw error
}
export async function clearRevenueSchedule(invoiceId: string) {
  const { error } = await requireSupabase().rpc('clear_revenue_schedule', { p_invoice: invoiceId })
  if (error) throw error
}
export async function revenueRecognition(start: string, end: string) {
  const { data, error } = await requireSupabase().rpc('revenue_recognition', { p_start: start, p_end: end })
  if (error) throw error
  return data ?? []
}
