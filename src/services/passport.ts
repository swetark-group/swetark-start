import { allRows } from '@/lib/all-rows'
import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database.types'
import type { EntryKind, AvailabilityStatus, VerificationLevel } from '@/features/passport/labels'

type Tables = Database['public']['Tables']
export type PassportEntry = Tables['passport_entries']['Row']
export type EmploymentPreferences = Tables['employment_preferences']['Row']

export interface EntryInput {
  title: string
  issuer_name?: string
  detail?: string
  location?: string
  start_date?: string
  end_date?: string
  valid_until?: string
  description?: string
  document_id?: string
}

const nz = (v?: string) => (v && v.trim() ? v.trim() : null)

export async function listMyEntries(userId: string) {
  const { data, error } = await requireSupabase()
    .from('passport_entries')
    .select('*')
    .eq('owner_id', userId)
    .order('start_date', { ascending: false, nullsFirst: false })
    .order('revision', { ascending: false })
  if (error) throw error
  return data
}

export async function addEntry(kind: EntryKind, i: EntryInput): Promise<void> {
  const { error } = await requireSupabase().rpc('add_passport_entry', {
    p_kind: kind,
    p_title: i.title,
    p_issuer_name: nz(i.issuer_name) as string,
    p_detail: nz(i.detail) as string,
    p_location: nz(i.location) as string,
    p_start_date: nz(i.start_date) as string,
    p_end_date: nz(i.end_date) as string,
    p_valid_until: nz(i.valid_until) as string,
    p_description: nz(i.description) as string,
    p_document_id: nz(i.document_id) as string,
  })
  if (error) throw error
}

export async function reviseEntry(id: string, i: EntryInput): Promise<void> {
  const { error } = await requireSupabase().rpc('revise_passport_entry', {
    p_entry_id: id,
    p_title: i.title,
    p_issuer_name: nz(i.issuer_name) as string,
    p_detail: nz(i.detail) as string,
    p_location: nz(i.location) as string,
    p_start_date: nz(i.start_date) as string,
    p_end_date: nz(i.end_date) as string,
    p_valid_until: nz(i.valid_until) as string,
    p_description: nz(i.description) as string,
    p_document_id: nz(i.document_id) as string,
  })
  if (error) throw error
}

export async function withdrawEntry(id: string): Promise<void> {
  const { error } = await requireSupabase().rpc('withdraw_passport_entry', { p_entry_id: id })
  if (error) throw error
}

export async function listMySkills(userId: string) {
  const { data, error } = await requireSupabase()
    .from('passport_skills_classified')
    .select('id, skill_id, note, status, claimed_at, provenance, claimed_level')
    .eq('owner_id', userId)
    .eq('status', 'current')
    .order('claimed_at', { ascending: false })
  if (error) throw error
  return data
}

/** Approved master-data records of one type (skills, industries, job roles). */
export async function listApprovedRecords(typeCode: 'skill' | 'industry' | 'job_role') {
  const supabase = requireSupabase()
  const { data: type, error: typeError } = await supabase
    .from('master_data_types')
    .select('id')
    .eq('code', typeCode)
    .single()
  if (typeError) throw typeError
  return allRows((from, to) =>
    supabase
      .from('master_data_records')
      .select('id, identifier, name, parent_id')
      .eq('type_id', type.id)
      .in('status', ['approved', 'active'])
      .order('name')
      .order('id')
      .range(from, to),
  )
}

export async function claimSkill(skillId: string, note?: string): Promise<void> {
  const { error } = await requireSupabase().rpc('claim_skill', {
    p_skill_id: skillId,
    p_note: nz(note) as string,
  })
  if (error) throw error
}

export async function withdrawSkill(id: string): Promise<void> {
  const { error } = await requireSupabase().rpc('withdraw_skill', { p_skill_row_id: id })
  if (error) throw error
}

export async function getAvailability(userId: string) {
  const { data, error } = await requireSupabase()
    .from('participant_availability_status')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function setAvailability(status: AvailabilityStatus, noticeDays: number | null, note?: string) {
  const { error } = await requireSupabase().rpc('set_my_availability', {
    p_status: status,
    p_notice_days: noticeDays as number,
    p_note: nz(note) as string,
  })
  if (error) throw error
}

export async function confirmAvailability(): Promise<void> {
  const { error } = await requireSupabase().rpc('confirm_my_availability')
  if (error) throw error
}

export async function listAvailabilityHistory(userId: string) {
  const { data, error } = await requireSupabase()
    .from('availability_history')
    .select('id, event, status, notice_days, note, recorded_at')
    .eq('owner_id', userId)
    .order('recorded_at', { ascending: false })
    .limit(30)
  if (error) throw error
  return data
}

export async function getPreferences(userId: string) {
  const { data, error } = await requireSupabase()
    .from('employment_preferences')
    .select('*')
    .eq('owner_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function savePreferences(prefs: Record<string, unknown>): Promise<void> {
  const { error } = await requireSupabase().rpc('save_my_employment_preferences', {
    p_prefs: prefs as never,
  })
  if (error) throw error
}

/* ------------------------------------------------------------ verification */

export async function listCurrentVerifications(ownerIds: string[]) {
  if (ownerIds.length === 0) return []
  const { data, error } = await requireSupabase()
    .from('passport_current_verifications')
    .select('id, owner_id, entry_id, skill_row_id, field_name, level, outcome, note, verified_at')
    .in('owner_id', ownerIds)
  if (error) throw error
  return data
}
export type CurrentVerification = Awaited<ReturnType<typeof listCurrentVerifications>>[number]

export async function recordVerification(input: {
  entryId?: string
  skillRowId?: string
  field: string
  level: VerificationLevel
  outcome: 'verified' | 'rejected'
  note?: string
}): Promise<void> {
  const { error } = await requireSupabase().rpc('record_passport_verification', {
    p_entry_id: (input.entryId ?? null) as string,
    p_skill_row_id: (input.skillRowId ?? null) as string,
    p_field: input.field,
    p_level: input.level,
    p_outcome: input.outcome,
    p_note: nz(input.note) as string,
  })
  if (error) throw error
}

/** Passports visible to a reviewer (their organisation), newest first. */
export async function listReviewEntries() {
  const { data, error } = await requireSupabase()
    .from('passport_entries')
    .select('*')
    .eq('status', 'current')
    .order('created_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}

export async function listReviewSkills() {
  const { data, error } = await requireSupabase()
    .from('passport_skills_classified')
    .select('id, owner_id, skill_id, note, claimed_at, provenance, organisation_id')
    .eq('status', 'current')
    .order('claimed_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}

export async function getMyIdentity(userId: string) {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('full_name, stdp_id')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

/** Employer confirmation of passport entries (proposed design PD-03.8). */
export async function requestEmployerVerification(entryId: string, employerOrgId: string) {
  const { error } = await requireSupabase().rpc('request_employer_verification', {
    p_entry_id: entryId,
    p_employer_org: employerOrgId,
  })
  if (error) throw error
}
export async function withdrawEmployerVerification(requestId: string) {
  const { error } = await requireSupabase().rpc('withdraw_employer_verification', {
    p_request_id: requestId,
  })
  if (error) throw error
}
export async function listMyEmployerRequests() {
  const { data, error } = await requireSupabase()
    .from('employer_verification_requests')
    .select('id, entry_id, employer_org_id, status, requested_at, decided_at, decision_note')
    .order('requested_at', { ascending: false })
  if (error) throw error
  return data
}
export async function employerInbox() {
  const { data, error } = await requireSupabase().rpc('employer_verification_inbox')
  if (error) throw error
  return data ?? []
}
export async function decideEmployerVerification(requestId: string, confirm: boolean, note: string | null) {
  const { error } = await requireSupabase().rpc('decide_employer_verification', {
    p_request_id: requestId,
    p_confirm: confirm,
    p_note: note as string,
  })
  if (error) throw error
}

/** Country and region on the person's own profile, and the geography report (PD-03.9). */
export async function myLocation() {
  const { data, error } = await requireSupabase().rpc('my_location')
  if (error) throw error
  return data?.[0] ?? { country_code: null, region: null }
}
export async function setMyLocation(country: string | null, region: string | null) {
  const { error } = await requireSupabase().rpc('set_my_location', {
    p_country: country as string,
    p_region: region as string,
  })
  if (error) throw error
}
export async function geographyReport() {
  const { data, error } = await requireSupabase().rpc('geography_report')
  if (error) throw error
  return data ?? []
}

/** KPI scorecards: targets are typed by an administrator; actuals come from recorded data (proposed design PD-15.3). */
export async function kpiScorecard() {
  const { data, error } = await requireSupabase().rpc('kpi_progress')
  if (error) throw error
  return data ?? []
}
export async function setKpiTarget(i: {
  organisationId: string
  metric: string
  target: number
  start: string
  end: string
  notes: string | null
  programmeId?: string | null
}) {
  const { error } = await requireSupabase().rpc('set_kpi_target_scoped', {
    p_org: i.organisationId,
    p_metric: i.metric,
    p_target: i.target,
    p_start: i.start,
    p_end: i.end,
    p_notes: i.notes as string,
    p_programme: (i.programmeId ?? null) as string,
  })
  if (error) throw error
}
export async function retireKpiTarget(id: string) {
  const { error } = await requireSupabase().rpc('retire_kpi_target', { p_target_id: id })
  if (error) throw error
}

// ---- management snapshots (proposed design PD-15.4)
export async function takeManagementSnapshot() {
  const { data, error } = await requireSupabase().rpc('take_management_snapshot')
  if (error) throw error
  return data
}
export async function listManagementSnapshots() {
  const { data, error } = await requireSupabase()
    .from('management_snapshots')
    .select('taken_at, section, metric, value, unit')
    .order('taken_at')
    .limit(5000)
  if (error) throw error
  return data
}

// ---- free-form KPI formulas (proposed design PD-15.7)
export async function kpiFormulaValues(start: string, end: string) {
  const { data, error } = await requireSupabase().rpc('kpi_formula_values', { p_start: start, p_end: end })
  if (error) throw error
  return data ?? []
}
export async function saveKpiFormula(i: {
  organisationId: string
  name: string
  leftMetric: string
  operator: string
  rightMetric: string | null
  rightConstant: number | null
  asPercent: boolean
}) {
  const { error } = await requireSupabase().rpc('save_kpi_formula', {
    p_org: i.organisationId,
    p_name: i.name,
    p_left_metric: i.leftMetric,
    p_operator: i.operator,
    p_right_metric: i.rightMetric as string, // null means the second term is a number (the generated type does not allow null)
    p_right_constant: i.rightConstant as number,
    p_as_percent: i.asPercent,
  })
  if (error) throw error
}
export async function retireKpiFormula(id: string) {
  const { error } = await requireSupabase().rpc('retire_kpi_formula', { p_formula_id: id })
  if (error) throw error
}

// ---- forecasting history (proposed design PD-15.8)
export async function kpiMonthlyHistory(organisationId: string, metric: string, months: number) {
  const { data, error } = await requireSupabase().rpc('kpi_monthly_history', {
    p_org: organisationId,
    p_metric: metric,
    p_months: months,
  })
  if (error) throw error
  return (data ?? []).map((r) => ({ monthStart: r.month_start, value: Number(r.value) }))
}
