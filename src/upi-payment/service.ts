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
export async function listUpiPrices(): Promise<Map<string, number>> {
  const { data, error } = await rpc().from('upi_trial_prices').select('programme_id, price_paise')
  if (error) throw error
  return new Map((data ?? []).map((r) => [r.programme_id, r.price_paise]))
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

export async function submitUtr(orderId: string, utr: string): Promise<UpiSubmitResult> {
  const { data, error } = await rpc().rpc('upi_trial_submit_utr', { p_order: orderId, p_utr: utr })
  if (error) throw error
  return data as unknown as UpiSubmitResult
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
    .select('enabled, upi_id, business_name, gstin, supplier_address, supplier_state_code')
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
