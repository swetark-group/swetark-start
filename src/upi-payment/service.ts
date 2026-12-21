// UPI-TRIAL. All database calls for the trial. The database decides everything that matters (amount, access, invoice).
import { requireSupabase } from '@/lib/supabase'
import type { UpiInvoice, UpiOrder, UpiSettings, UpiSubmitResult } from './types'

const rpc = () => requireSupabase()

export async function isUpiTrialOn(): Promise<boolean> {
  const { data, error } = await rpc().rpc('upi_trial_enabled')
  if (error) throw error
  return data === true
}

/** programme id -> price in paise, for programmes that can be bought with UPI (active prices only). */
/** The UPI price per programme: the total the student pays, and the GST rate inside it. */
export type UpiPrice = { paise: number; taxPercent: number }

export async function listUpiPrices(): Promise<Map<string, UpiPrice>> {
  const { data, error } = await rpc()
    .from('upi_trial_prices')
    .select('programme_id, price_paise, tax_percent')
  if (error) throw error
  return new Map(
    (data ?? []).map((r) => [r.programme_id, { paise: r.price_paise, taxPercent: Number(r.tax_percent) }]),
  )
}

export async function createUpiOrder(programmeId: string, stateCode: string): Promise<UpiOrder> {
  const { data, error } = await rpc().rpc('upi_trial_create_order', {
    p_programme: programmeId,
    p_state_code: stateCode,
  })
  if (error) throw error
  return data as unknown as UpiOrder
}

export async function getUpiOrder(orderId: string): Promise<UpiOrder> {
  const { data, error } = await rpc().rpc('upi_trial_get_order', { p_order: orderId })
  if (error) throw error
  return data as unknown as UpiOrder
}

export async function listMyUpiOrders(): Promise<UpiOrder[]> {
  const { data, error } = await rpc().rpc('upi_trial_my_orders')
  if (error) throw error
  return (data ?? []) as unknown as UpiOrder[]
}

const BUCKET = 'upi-trial'
const MAX_FILE_BYTES = 5 * 1024 * 1024
const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

/** null when the file is fine, otherwise what to tell the person. */
export function checkUpiFile(file: File): string | null {
  if (!FILE_TYPES.includes(file.type)) return 'Choose a photo (JPG, PNG or WebP) or a PDF.'
  if (file.size > MAX_FILE_BYTES) return 'The file must be 5 MB or smaller.'
  if (file.size === 0) return 'The file is empty.'
  return null
}

function safeName(name: string): string {
  return (
    name
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(-60) || 'file'
  )
}

async function upload(path: string, file: File) {
  const { error } = await rpc()
    .storage.from(BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type, cacheControl: 'private, max-age=0' })
  if (error) throw error
}

/** Upload the payment screenshot, then send the whole payment for verification. */
export async function submitPayment(
  orderId: string,
  i: { utr: string; name: string; amountPaise: number; file: File },
): Promise<UpiSubmitResult> {
  const problem = checkUpiFile(i.file)
  if (problem) throw new Error(problem)
  const { data: auth } = await rpc().auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('Sign in first.')
  const path = `${uid}/${orderId}-${Date.now()}-${safeName(i.file.name)}`
  await upload(path, i.file)
  const { data, error } = await rpc().rpc('upi_trial_submit_payment', {
    p_order: orderId,
    p_utr: i.utr,
    p_name: i.name,
    p_amount_paise: i.amountPaise,
    p_proof_path: path,
    p_proof_name: i.file.name.slice(0, 200),
  })
  if (error) throw error
  return data as unknown as UpiSubmitResult
}

/** A short-lived link to the QR image or to a payment screenshot. */
export async function upiFileUrl(path: string): Promise<string> {
  const { data, error } = await rpc().storage.from(BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

// ---- Super Administrator: the payment QR image
export async function uploadUpiQr(file: File) {
  const problem = checkUpiFile(file)
  if (problem) throw new Error(problem)
  if (file.type === 'application/pdf') throw new Error('Choose an image of the QR code (JPG, PNG or WebP).')
  const path = `qr/${Date.now()}-${safeName(file.name)}`
  await upload(path, file)
  const { error } = await rpc().rpc('set_upi_trial_qr', { p_path: path, p_name: file.name.slice(0, 200) })
  if (error) throw error
}

export async function clearUpiQr() {
  const { error } = await rpc().rpc('clear_upi_trial_qr')
  if (error) throw error
}

export async function getUpiInvoice(orderId: string): Promise<UpiInvoice> {
  const { data, error } = await rpc().rpc('upi_trial_get_invoice', { p_order: orderId })
  if (error) throw error
  return data as unknown as UpiInvoice
}

// ---- Super Administrator
export async function listUpiOrdersForReview(status: string | null): Promise<UpiOrder[]> {
  const { data, error } = await rpc().rpc('upi_trial_admin_orders', status ? { p_status: status } : {})
  if (error) throw error
  return (data ?? []) as unknown as UpiOrder[]
}

export async function approveUpiOrder(orderId: string) {
  const { error } = await rpc().rpc('upi_trial_approve', { p_order: orderId })
  if (error) throw error
}

export async function rejectUpiOrder(orderId: string, reason: string) {
  const { error } = await rpc().rpc('upi_trial_reject', { p_order: orderId, p_reason: reason })
  if (error) throw error
}

export async function getUpiSettings(): Promise<UpiSettings> {
  const { data, error } = await rpc()
    .from('upi_trial_settings')
    .select('enabled, upi_id, business_name, gstin, supplier_address, supplier_state_code, qr_path, qr_name')
    .maybeSingle()
  if (error) throw error
  return (
    data ?? {
      enabled: false,
      upi_id: null,
      business_name: null,
      gstin: null,
      supplier_address: null,
      supplier_state_code: null,
      qr_path: null,
      qr_name: null,
    }
  )
}

export async function saveUpiSettings(s: {
  upi_id: string
  business_name: string
  gstin: string
  address: string
  state_code: string
}) {
  const { error } = await rpc().rpc('set_upi_trial_settings', {
    p_upi_id: s.upi_id,
    p_business_name: s.business_name,
    p_gstin: s.gstin,
    p_address: s.address,
    p_state_code: s.state_code,
  })
  if (error) throw error
}

export async function setUpiTrialOn(on: boolean) {
  const { error } = await rpc().rpc('set_upi_trial_enabled', { p_enabled: on })
  if (error) throw error
}

export async function setUpiPrice(programmeId: string, paise: number, active: boolean) {
  const { error } = await rpc().rpc('set_upi_trial_price', {
    p_programme: programmeId,
    p_paise: paise,
    p_active: active,
  })
  if (error) throw error
}
