import { requireSupabase } from '@/lib/supabase'

export async function listProgrammes() {
  const { data, error } = await requireSupabase()
    .from('programmes')
    .select('id, code, name, description, status, capacity')
    .order('code')
  if (error) throw error
  return data
}
export type Programme = Awaited<ReturnType<typeof listProgrammes>>[number]

export async function createProgramme(i: {
  code: string
  name: string
  description?: string
  capacity?: number
}) {
  const { error } = await requireSupabase()
    .from('programmes')
    .insert({
      code: i.code.trim().toUpperCase(),
      name: i.name.trim(),
      description: i.description?.trim() || null,
      capacity: i.capacity ?? null,
    })
  if (error) throw error
}

export async function updateProgramme(
  id: string,
  patch: { status?: 'draft' | 'published' | 'retired'; capacity?: number | null },
) {
  const { error } = await requireSupabase().from('programmes').update(patch).eq('id', id)
  if (error) throw error
}

export async function listCourses(programmeId: string) {
  const { data, error } = await requireSupabase()
    .from('courses')
    .select('id, programme_id, title, sequence, hours, is_practical, status')
    .eq('programme_id', programmeId)
    .eq('status', 'active')
    .order('sequence')
  if (error) throw error
  return data
}

export async function addCourse(
  programmeId: string,
  i: { title: string; sequence: number; hours?: number; is_practical: boolean },
) {
  const { error } = await requireSupabase()
    .from('courses')
    .insert({
      programme_id: programmeId,
      title: i.title.trim(),
      sequence: i.sequence,
      hours: i.hours ?? null,
      is_practical: i.is_practical,
    })
  if (error) throw error
}

export async function removeCourse(id: string) {
  const { error } = await requireSupabase().from('courses').update({ status: 'inactive' }).eq('id', id)
  if (error) throw error
}

export async function listProgrammeSkills(programmeId: string) {
  const { data, error } = await requireSupabase()
    .from('programme_skills')
    .select('id, skill_id, level')
    .eq('programme_id', programmeId)
    .eq('status', 'active')
  if (error) throw error
  return data
}

export async function addProgrammeSkill(programmeId: string, skillId: string, level: number) {
  const { error } = await requireSupabase()
    .from('programme_skills')
    .insert({ programme_id: programmeId, skill_id: skillId, level })
  if (error) throw error
}

export async function removeProgrammeSkill(id: string) {
  const { error } = await requireSupabase()
    .from('programme_skills')
    .update({ status: 'inactive' })
    .eq('id', id)
  if (error) throw error
}

export async function listEnrolments() {
  const { data, error } = await requireSupabase()
    .from('enrolments')
    .select(
      'id, programme_id, participant_id, status, requested_at, decided_at, decision_reason, completed_at',
    )
    .order('requested_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}
export type Enrolment = Awaited<ReturnType<typeof listEnrolments>>[number]

export async function requestEnrolment(programmeId: string) {
  const { error } = await requireSupabase().rpc('request_enrolment', { p_programme_id: programmeId })
  if (error) throw error
}
export async function decideEnrolment(id: string, approve: boolean, reason: string) {
  const { error } = await requireSupabase().rpc('decide_enrolment', {
    p_enrolment_id: id,
    p_approve: approve,
    p_reason: reason,
  })
  if (error) throw error
}
export async function withdrawEnrolment(id: string) {
  const { error } = await requireSupabase().rpc('withdraw_enrolment', { p_enrolment_id: id })
  if (error) throw error
}

export async function listCourseProgress(enrolmentIds: string[]) {
  if (enrolmentIds.length === 0) return []
  const { data, error } = await requireSupabase()
    .from('course_progress')
    .select('id, enrolment_id, course_id, status, note, recorded_at')
    .in('enrolment_id', enrolmentIds)
  if (error) throw error
  return data
}
export async function recordCourseProgress(
  enrolmentId: string,
  courseId: string,
  status: 'not_started' | 'in_progress' | 'completed',
  note?: string,
) {
  const { error } = await requireSupabase().rpc('record_course_progress', {
    p_enrolment_id: enrolmentId,
    p_course_id: courseId,
    p_status: status,
    p_note: (note?.trim() || null) as string,
  })
  if (error) throw error
}

export async function getSuggestions(frameworkId: string) {
  const { data, error } = await requireSupabase().rpc('programme_suggestions', {
    p_framework_id: frameworkId,
  })
  if (error) throw error
  return data
}
