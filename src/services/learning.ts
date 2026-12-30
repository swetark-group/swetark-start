import { allRows } from '@/lib/all-rows'
import { requireSupabase } from '@/lib/supabase'

export async function listProgrammes() {
  const { data, error } = await requireSupabase()
    .from('programmes')
    .select('id, code, name, description, status, capacity, free_for_students, free_for_partners')
    .order('code')
  if (error) throw error
  return data
}
export type Programme = Awaited<ReturnType<typeof listProgrammes>>[number]

/** The code is the only thing about a course that must differ from every other course. */
const codeTaken = (error: { code?: string; message: string }) =>
  error.code === '23505' && /code/.test(error.message)
    ? new Error('Another course already uses that programme code.')
    : error

export async function createProgramme(i: {
  code: string
  name: string
  description?: string
  capacity?: number
  freeForStudents?: boolean
  freeForPartners?: boolean
}): Promise<string> {
  const { data, error } = await requireSupabase()
    .from('programmes')
    .insert({
      code: i.code.trim(),
      name: i.name.trim(),
      description: i.description?.trim() || null,
      capacity: i.capacity ?? null,
      free_for_students: i.freeForStudents ?? false,
      free_for_partners: i.freeForPartners ?? false,
    })
    .select('id')
    .single()
  if (error) throw codeTaken(error)
  return data.id
}

export async function updateProgramme(
  id: string,
  patch: {
    code?: string
    status?: 'draft' | 'published' | 'retired'
    capacity?: number | null
    name?: string
    description?: string | null
    free_for_students?: boolean
    free_for_partners?: boolean
  },
) {
  const { error } = await requireSupabase().from('programmes').update(patch).eq('id', id)
  if (error) throw codeTaken(error)
}

export type ProgrammeDeleteImpact = {
  enrolments: number
  certificates: number
  assessment_results: number
  exam_attempts: number
  sessions: number
  chapters: number
  questions: number
  mock_tests: number
  modules: number
  draft_invoices_deleted: number
  invoices_kept: number
  upi_orders_kept?: number
}

/** How many records deleting a course would erase or keep. Super Administrator only. */
export async function getProgrammeDeleteImpact(id: string): Promise<ProgrammeDeleteImpact> {
  const { data, error } = await requireSupabase().rpc('programme_delete_impact', { p_programme: id })
  if (error) throw error
  return data as unknown as ProgrammeDeleteImpact
}

/** Deletes a course together with its enrolments, certificates, results and other records. Invoices and payments are kept. Super Administrator only. */
export async function deleteProgramme(id: string) {
  const { error } = await requireSupabase().rpc('delete_programme', { p_programme: id })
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

/** The skills every visible course teaches, for course suggestions. */
export async function listAllProgrammeSkills() {
  return allRows((from, to) =>
    requireSupabase()
      .from('programme_skills')
      .select('programme_id, skill_id')
      .eq('status', 'active')
      .order('id')
      .range(from, to),
  )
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

export async function listEnrolments(programmeId?: string) {
  let query = requireSupabase()
    .from('enrolments')
    .select(
      'id, programme_id, participant_id, status, requested_at, decided_at, decision_reason, completed_at',
    )
  if (programmeId) query = query.eq('programme_id', programmeId)
  const { data, error } = await query.order('requested_at', { ascending: false }).limit(300)
  if (error) throw error
  return data
}

/** The signed-in person's own enrolments: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyEnrolments(userId: string) {
  const { data, error } = await requireSupabase()
    .from('enrolments')
    .select(
      'id, programme_id, participant_id, status, requested_at, decided_at, decision_reason, completed_at',
    )
    .eq('participant_id', userId)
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

/** Courses that teach a missing skill below the level the role needs. */
export async function getFirstSteps(frameworkId: string) {
  const { data, error } = await requireSupabase().rpc('programme_first_steps', {
    p_framework_id: frameworkId,
  })
  if (error) throw error
  return data
}

// ---- assessment and certification (Phase 07)
export async function listAssessments() {
  const { data, error } = await requireSupabase()
    .from('assessments')
    .select(
      'id, programme_id, title, max_score, pass_mark, status, duration_minutes, draw_count, max_attempts, attempt_gap_days',
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export async function createAssessment(i: {
  programme_id: string
  title: string
  max_score: number
  pass_mark: number
  duration_minutes?: number | null
}) {
  const { error } = await requireSupabase().from('assessments').insert(i)
  if (error) throw error
}
export async function setAssessmentStatus(id: string, status: 'draft' | 'published' | 'retired') {
  const { error } = await requireSupabase().from('assessments').update({ status }).eq('id', id)
  if (error) throw error
}
export async function listAssessmentResults() {
  const { data, error } = await requireSupabase()
    .from('assessment_results')
    .select('id, assessment_id, enrolment_id, participant_id, score, outcome, notes, is_current, recorded_at')
    .eq('is_current', true)
    .order('recorded_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}

/** The signed-in person's own results: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyAssessmentResults(userId: string) {
  const { data, error } = await requireSupabase()
    .from('assessment_results')
    .select('id, assessment_id, enrolment_id, participant_id, score, outcome, notes, is_current, recorded_at')
    .eq('participant_id', userId)
    .eq('is_current', true)
    .order('recorded_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return data
}
export async function recordAssessmentResult(
  assessmentId: string,
  enrolmentId: string,
  score: number,
  notes: string,
) {
  const { error } = await requireSupabase().rpc('record_assessment_result', {
    p_assessment_id: assessmentId,
    p_enrolment_id: enrolmentId,
    p_score: score,
    p_notes: notes,
  })
  if (error) throw error
}
export async function listCertificates() {
  const { data, error } = await requireSupabase()
    .from('certificates')
    .select(
      'id, certificate_number, verify_code, participant_id, enrolment_id, programme_id, status, issued_at, valid_until, revoke_reason',
    )
    .order('issued_at', { ascending: false })
  if (error) throw error
  return data
}

/** The signed-in person's own certificates: an administrator can read everyone's, and must not see them as theirs. */
export async function listMyCertificates(userId: string) {
  const { data, error } = await requireSupabase()
    .from('certificates')
    .select(
      'id, certificate_number, verify_code, participant_id, enrolment_id, programme_id, status, issued_at, valid_until, revoke_reason',
    )
    .eq('participant_id', userId)
    .order('issued_at', { ascending: false })
  if (error) throw error
  return data
}
export async function getCertificateBlockers(enrolmentId: string): Promise<string[]> {
  const { data, error } = await requireSupabase().rpc('certificate_blockers', { p_enrolment_id: enrolmentId })
  if (error) throw error
  return data ?? []
}
export async function issueCertificate(enrolmentId: string, validUntil: string) {
  const { error } = await requireSupabase().rpc('issue_certificate', {
    p_enrolment_id: enrolmentId,
    p_valid_until: (validUntil || null) as string,
  })
  if (error) throw error
}
export async function revokeCertificate(id: string, reason: string) {
  const { error } = await requireSupabase().rpc('revoke_certificate', {
    p_certificate_id: id,
    p_reason: reason,
  })
  if (error) throw error
}
export async function verifyCertificate(number: string) {
  const { data, error } = await requireSupabase().rpc('verify_certificate', { p_number: number })
  if (error) throw error
  return data
}
/** Public check by random code (no sign-in): shows only name, programme, dates and status (PD-09.5). */
export async function publicVerifyCertificate(code: string) {
  const { data, error } = await requireSupabase().rpc('public_verify_certificate', { p_code: code })
  if (error) throw error
  return data?.[0] ?? null
}
export async function getMyCompetencyStatus() {
  const { data, error } = await requireSupabase().rpc('my_competency_status')
  if (error) throw error
  return data?.[0] ?? null
}
