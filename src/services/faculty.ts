import { requireSupabase } from '@/lib/supabase'

export type FacultyTier = 'faculty' | 'trainer' | 'master_trainer' | 'mentor'
export const TIER_LABEL: Record<FacultyTier, string> = {
  faculty: 'Faculty',
  trainer: 'Trainer',
  master_trainer: 'Master Trainer',
  mentor: 'Mentor',
}

export async function listFaculty() {
  const { data, error } = await requireSupabase()
    .from('faculty_profiles')
    .select('user_id, tier, status, headline, bio, partnership_id, decision_reason, created_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export type FacultyRow = Awaited<ReturnType<typeof listFaculty>>[number]

export async function applyAsFaculty(tier: FacultyTier, headline: string, bio: string) {
  const { error } = await requireSupabase().rpc('apply_as_faculty', {
    p_tier: tier,
    p_headline: headline,
    p_bio: bio,
  })
  if (error) throw error
}
export async function updateMyFacultyProfile(userId: string, headline: string, bio: string) {
  const { error } = await requireSupabase()
    .from('faculty_profiles')
    .update({ headline, bio: bio || null })
    .eq('user_id', userId)
  if (error) throw error
}
export async function decideFaculty(
  userId: string,
  action: 'approve' | 'reject' | 'suspend' | 'reactivate',
  reason: string,
) {
  const { error } = await requireSupabase().rpc('decide_faculty', {
    p_user_id: userId,
    p_action: action,
    p_reason: reason,
  })
  if (error) throw error
}
export async function setFacultyPartnership(userId: string, partnershipId: string | null) {
  const { error } = await requireSupabase().rpc('set_faculty_partnership', {
    p_user_id: userId,
    p_partnership_id: partnershipId as string,
  })
  if (error) throw error
}

export async function listFacultySkills(userId: string) {
  const { data, error } = await requireSupabase()
    .from('faculty_skills')
    .select('id, skill_id')
    .eq('user_id', userId)
    .eq('status', 'active')
  if (error) throw error
  return data
}
export async function addFacultySkill(userId: string, skillId: string) {
  const { error } = await requireSupabase()
    .from('faculty_skills')
    .insert({ user_id: userId, skill_id: skillId })
  if (error) throw error
}
export async function removeFacultySkill(id: string) {
  const { error } = await requireSupabase().from('faculty_skills').update({ status: 'inactive' }).eq('id', id)
  if (error) throw error
}

export async function listAllocations() {
  const { data, error } = await requireSupabase()
    .from('faculty_allocations')
    .select('id, course_id, faculty_id, role, status')
    .eq('status', 'active')
  if (error) throw error
  return data
}
export async function allocateFaculty(courseId: string, facultyId: string, role: 'lead' | 'support') {
  const { error } = await requireSupabase().rpc('allocate_faculty', {
    p_course_id: courseId,
    p_faculty_id: facultyId,
    p_role: role,
  })
  if (error) throw error
}
export async function endAllocation(id: string) {
  const { error } = await requireSupabase().rpc('end_allocation', { p_allocation_id: id })
  if (error) throw error
}

// ---- partnerships
export type PartnershipType = 'university' | 'professional_body' | 'corporate' | 'knowledge_alliance'
export const PARTNERSHIP_LABEL: Record<PartnershipType, string> = {
  university: 'University',
  professional_body: 'Professional body',
  corporate: 'Corporate',
  knowledge_alliance: 'Knowledge alliance',
}
export async function listPartnerships() {
  const { data, error } = await requireSupabase()
    .from('partnerships')
    .select(
      'id, organisation_id, partnership_type, status, starts_on, ends_on, summary, registration_code, student_email_domains',
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export async function createPartnership(i: {
  organisation_id: string
  partnership_type: PartnershipType
  starts_on?: string
  ends_on?: string
  summary?: string
}) {
  const { error } = await requireSupabase()
    .from('partnerships')
    .insert({
      organisation_id: i.organisation_id,
      partnership_type: i.partnership_type,
      starts_on: i.starts_on || null,
      ends_on: i.ends_on || null,
      summary: i.summary?.trim() || null,
    })
  if (error) throw error
}
export async function setPartnershipStatus(id: string, status: 'proposed' | 'active' | 'ended') {
  const { error } = await requireSupabase().from('partnerships').update({ status }).eq('id', id)
  if (error) throw error
}
export async function listPartnershipProgrammes(partnershipId: string) {
  const { data, error } = await requireSupabase()
    .from('partnership_programmes')
    .select('id, programme_id, contribution')
    .eq('partnership_id', partnershipId)
    .eq('status', 'active')
  if (error) throw error
  return data
}
export async function linkPartnershipProgramme(partnershipId: string, programmeId: string) {
  const { error } = await requireSupabase()
    .from('partnership_programmes')
    .insert({ partnership_id: partnershipId, programme_id: programmeId })
  if (error) throw error
}
export async function unlinkPartnershipProgramme(id: string) {
  const { error } = await requireSupabase()
    .from('partnership_programmes')
    .update({ status: 'inactive' })
    .eq('id', id)
  if (error) throw error
}

/** Faculty levels and the Faculty Academy (proposed design PD-06.2). */
export async function setFacultyTier(userId: string, tier: FacultyTier, reason: string) {
  const { error } = await requireSupabase().rpc('set_faculty_tier', {
    p_user_id: userId,
    p_tier: tier,
    p_reason: reason,
  })
  if (error) throw error
}
export async function setFacultyAcademy(programmeId: string, flag: boolean) {
  const { error } = await requireSupabase().rpc('set_faculty_academy', {
    p_programme_id: programmeId,
    p_flag: flag,
  })
  if (error) throw error
}
export async function listAcademyProgrammes() {
  const { data, error } = await requireSupabase()
    .from('programmes')
    .select('id, code, name, status, is_faculty_academy')
    .order('code')
  if (error) throw error
  return data
}
export async function listTierHistory() {
  const { data, error } = await requireSupabase()
    .from('faculty_tier_history')
    .select('id, user_id, from_tier, to_tier, reason, changed_at')
    .order('changed_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

/** Courses the signed-in faculty member is allocated to, with how many participants are enrolled. */
export async function listMyTeachingCourses() {
  const { data, error } = await requireSupabase().rpc('faculty_my_courses')
  if (error) throw error
  return data
}
export type TeachingCourse = Awaited<ReturnType<typeof listMyTeachingCourses>>[number]

/** Participants of one allocated course: name, STDP ID, enrolment and course progress. No contact details. */
export async function listCourseParticipants(courseId: string) {
  const { data, error } = await requireSupabase().rpc('faculty_course_participants', {
    p_course_id: courseId,
  })
  if (error) throw error
  return data
}
