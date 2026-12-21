// UPI-TRIAL. Shapes returned by the upi_trial_* database functions.
export type UpiOrderStatus = 'awaiting_payment' | 'pending_review' | 'paid' | 'rejected' | 'expired'

export type UpiOrder = {
  id: string
  order_ref: string
  status: UpiOrderStatus
  programme_id: string
  programme_name: string
  student_name: string
  student_email: string | null
  state_code: string
  amount_paise: number
  /** GST rate inside amount_paise, in percent (0 = no tax). */
  tax_percent: number
  utr: string | null
  attempts: number
  attempts_left: number
  reject_reason: string | null
  created_at: string
  expires_at: string
  submitted_at: string | null
  decided_at: string | null
  enrolment_id: string | null
  invoice_id: string | null
  paid_name: string | null
  paid_amount_paise: number | null
  proof_path: string | null
  proof_name: string | null
  pay: { pa: string | null; pn: string | null; qr_path: string | null } | null
}

export type UpiSubmitResult =
  | { ok: true; attempts_left: number }
  | {
      ok: false
      reason:
        | 'bad_format'
        | 'bad_name'
        | 'wrong_amount'
        | 'no_proof'
        | 'duplicate'
        | 'too_many_attempts'
        | 'expired'
        | 'not_awaiting'
      attempts_left: number
    }

export type UpiInvoice = {
  invoice_number: string
  issued_at: string
  sac: string
  description: string
  supplier_name: string
  supplier_gstin: string
  supplier_address: string
  supplier_state_code: string
  buyer_name: string
  buyer_email: string | null
  buyer_state_code: string
  order_ref: string
  utr: string | null
  total_paise: number
  taxable_paise: number
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
  tax_percent: number
}

export type UpiSettings = {
  enabled: boolean
  upi_id: string | null
  business_name: string | null
  gstin: string | null
  supplier_address: string | null
  supplier_state_code: string | null
  qr_path: string | null
  qr_name: string | null
}
