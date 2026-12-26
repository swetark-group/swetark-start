import { requireSupabase } from '@/lib/supabase'

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'freelance', 'internship'] as const
export const WORKING_MODES = ['on_site', 'hybrid', 'remote'] as const
export type ApplicationStatus = 'applied' | 'shortlisted' | 'offered' | 'placed' | 'rejected' | 'withdrawn'

export async function listOpportunities() {
  const { data, error } = await requireSupabase()
    .from('opportunities')
    .select(
      'id, organisation_id, title, description, employment_type, working_mode, location, status, closes_on',
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export type Opportunity = Awaited<ReturnType<typeof listOpportunities>>[number]

export async function createOpportunity(i: {
  organisation_id: string
  title: string
  description?: string
  employment_type: string
  working_mode: string
  location?: string
  closes_on?: string
}) {
  const { error } = await requireSupabase()
    .from('opportunities')
    .insert({
      organisation_id: i.organisation_id,
      title: i.title.trim(),
      description: i.description?.trim() || null,
      employment_type: i.employment_type,
      working_mode: i.working_mode,
      location: i.location?.trim() || null,
      closes_on: i.closes_on || null,
    })
  if (error) throw error
}
export async function setOpportunityStatus(id: string, status: 'draft' | 'open' | 'closed') {
  const { error } = await requireSupabase().from('opportunities').update({ status }).eq('id', id)
  if (error) throw error
}
export async function listOpportunitySkills(opportunityId: string) {
  const { data, error } = await requireSupabase()
    .from('opportunity_skills')
    .select('id, skill_id, required_level')
    .eq('opportunity_id', opportunityId)
    .eq('status', 'active')
  if (error) throw error
  return data
}
export async function addOpportunitySkill(opportunityId: string, skillId: string, level: number) {
  const { error } = await requireSupabase()
    .from('opportunity_skills')
    .insert({ opportunity_id: opportunityId, skill_id: skillId, required_level: level })
  if (error) throw error
}
export async function removeOpportunitySkill(id: string) {
  const { error } = await requireSupabase()
    .from('opportunity_skills')
    .update({ status: 'inactive' })
    .eq('id', id)
  if (error) throw error
}

export async function listApplications() {
  const { data, error } = await requireSupabase()
    .from('applications')
    .select('id, opportunity_id, participant_id, status, applied_at, decision_note')
    .order('applied_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}

/** The signed-in person's own applications: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyApplications(userId: string) {
  const { data, error } = await requireSupabase()
    .from('applications')
    .select('id, opportunity_id, participant_id, status, applied_at, decision_note')
    .eq('participant_id', userId)
    .order('applied_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}
export async function applyToOpportunity(id: string) {
  const { error } = await requireSupabase().rpc('apply_to_opportunity', { p_opportunity_id: id })
  if (error) throw error
}
export async function withdrawApplication(id: string) {
  const { error } = await requireSupabase().rpc('withdraw_application', { p_application_id: id })
  if (error) throw error
}
export async function decideApplication(id: string, status: ApplicationStatus, note: string) {
  const { error } = await requireSupabase().rpc('decide_application', {
    p_application_id: id,
    p_status: status,
    p_note: note,
  })
  if (error) throw error
}

export async function listEmployers() {
  const { data, error } = await requireSupabase().rpc('list_employers')
  if (error) throw error
  return data ?? []
}
export async function listMyConsents() {
  const { data, error } = await requireSupabase()
    .from('talent_consents')
    .select('id, employer_org_id, status, source, granted_at, withdrawn_at')
    .order('granted_at', { ascending: false })
  if (error) throw error
  return data
}
export async function grantConsent(employerOrg: string) {
  const { error } = await requireSupabase().rpc('grant_talent_consent', { p_employer_org: employerOrg })
  if (error) throw error
}
export async function withdrawConsent(employerOrg: string) {
  const { error } = await requireSupabase().rpc('withdraw_talent_consent', { p_employer_org: employerOrg })
  if (error) throw error
}

export async function talentCandidates(opportunityId: string) {
  const { data, error } = await requireSupabase().rpc('talent_candidates', {
    p_opportunity_id: opportunityId,
  })
  if (error) throw error
  return data ?? []
}
export async function candidateDetail(opportunityId: string, participantId: string) {
  const { data, error } = await requireSupabase().rpc('candidate_match_detail', {
    p_opportunity_id: opportunityId,
    p_participant_id: participantId,
  })
  if (error) throw error
  return data ?? []
}

// ---- saved searches (proposed design PD-12.1)
export async function listSavedSearches() {
  const { data, error } = await requireSupabase()
    .from('saved_searches')
    .select('id, name, keyword, working_mode, employment_type')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export async function saveSearch(i: { name: string; keyword: string; mode: string; type: string }) {
  const { error } = await requireSupabase().rpc('save_search', {
    p_name: i.name,
    p_keyword: i.keyword,
    p_working_mode: i.mode,
    p_employment_type: i.type,
  })
  if (error) throw error
}
export async function deleteSavedSearch(id: string) {
  const { error } = await requireSupabase().rpc('delete_saved_search', { p_id: id })
  if (error) throw error
}

// ---- interviews (proposed design PD-12.2)
export async function listInterviews() {
  const { data, error } = await requireSupabase()
    .from('interviews')
    .select('id, application_id, participant_id, starts_at, ends_at, location, note, status')
    .order('starts_at')
  if (error) throw error
  return data
}

/** The signed-in person's own interviews: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyInterviews(userId: string) {
  const { data, error } = await requireSupabase()
    .from('interviews')
    .select('id, application_id, participant_id, starts_at, ends_at, location, note, status')
    .eq('participant_id', userId)
    .order('starts_at')
  if (error) throw error
  return data
}
export async function scheduleInterview(i: {
  applicationId: string
  startsAt: string
  endsAt: string
  location: string | null
  note: string | null
}) {
  const { error } = await requireSupabase().rpc('schedule_interview', {
    p_application_id: i.applicationId,
    p_starts_at: new Date(i.startsAt).toISOString(),
    p_ends_at: new Date(i.endsAt).toISOString(),
    p_location: i.location as string,
    p_note: i.note as string,
  })
  if (error) throw error
}
export async function cancelInterview(id: string) {
  const { error } = await requireSupabase().rpc('cancel_interview', { p_interview_id: id })
  if (error) throw error
}
