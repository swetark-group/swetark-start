import { requireSupabase } from '@/lib/supabase'

/** Students who join through a university or partner and get that partner's courses free. */
export type PartnerStudentStatus = 'pending' | 'approved' | 'rejected' | 'ended'
export const PARTNER_STUDENT_LABEL: Record<PartnerStudentStatus, string> = {
  pending: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Not approved',
  ended: 'Ended',
}

/** Turns what a person typed into the form the database expects (letters and digits only, upper case). */
export function cleanPartnerCode(raw: string) {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}
export function isPartnerCode(raw: string) {
  return /^[A-F0-9]{10}$/.test(cleanPartnerCode(raw))
}

export async function joinPartnership(code: string) {
  const { error } = await requireSupabase().rpc('join_partnership', { p_code: cleanPartnerCode(code) })
  if (error) throw error
}
export async function myPartnerships() {
  const { data, error } = await requireSupabase().rpc('my_partnerships')
  if (error) throw error
  return (data ?? []).map((r) => ({ ...r, status: r.status as PartnerStudentStatus }))
}
export async function myFreeProgrammes() {
  const { data, error } = await requireSupabase().rpc('my_free_programmes')
  if (error) throw error
  return new Map((data ?? []).map((r) => [r.programme_id, { reason: r.reason, partnerName: r.partner_name }]))
}
export async function partnershipStudents(partnershipId: string) {
  const { data, error } = await requireSupabase().rpc('partnership_students_list', {
    p_partnership: partnershipId,
  })
  if (error) throw error
  return (data ?? []).map((r) => ({ ...r, status: r.status as PartnerStudentStatus }))
}
export async function decidePartnershipStudent(id: string, approve: boolean, note: string) {
  const { error } = await requireSupabase().rpc('decide_partnership_student', {
    p_id: id,
    p_approve: approve,
    p_note: note.trim() || undefined,
  })
  if (error) throw error
}
export async function endPartnershipStudent(id: string, reason: string) {
  const { error } = await requireSupabase().rpc('end_partnership_student', { p_id: id, p_reason: reason })
  if (error) throw error
}
/** Called after sign-in: a verified university e-mail joins its partner at once. Returns how many partners were newly joined. */
export async function claimPartnerDomain() {
  const { data, error } = await requireSupabase().rpc('claim_partner_domain')
  if (error) throw error
  return data ?? 0
}

/** Turns what an administrator typed ("@Uni.ac.in, uni.ac.in; other.edu") into a list of lower-case domains. */
export function parseDomains(raw: string) {
  const out: string[] = []
  for (const part of raw.split(/[\s,;]+/)) {
    const d = part.trim().replace(/^@+/, '').toLowerCase()
    if (d && !out.includes(d)) out.push(d)
  }
  return out
}
export async function setPartnershipDomains(partnershipId: string, domains: string[]) {
  const { data, error } = await requireSupabase().rpc('set_partnership_domains', {
    p_partnership: partnershipId,
    p_domains: domains,
  })
  if (error) throw error
  return data ?? []
}
export async function rotatePartnershipCode(partnershipId: string) {
  const { data, error } = await requireSupabase().rpc('rotate_partnership_code', {
    p_partnership: partnershipId,
  })
  if (error) throw error
  return data as string
}
