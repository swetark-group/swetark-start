import { requireSupabase } from '@/lib/supabase'

export type MilestoneKind = 'course' | 'assessment' | 'manual'

export async function listMilestones(programmeId: string) {
  const { data, error } = await requireSupabase()
    .from('programme_milestones')
    .select('id, title, kind, course_id, assessment_id, sequence')
    .eq('programme_id', programmeId)
    .eq('status', 'active')
    .order('sequence')
  if (error) throw error
  return data
}
export async function addMilestone(i: {
  programme_id: string
  title: string
  kind: MilestoneKind
  course_id?: string
  assessment_id?: string
  sequence: number
}) {
  const { error } = await requireSupabase()
    .from('programme_milestones')
    .insert({
      programme_id: i.programme_id,
      title: i.title.trim(),
      kind: i.kind,
      course_id: i.kind === 'course' ? i.course_id : null,
      assessment_id: i.kind === 'assessment' ? i.assessment_id : null,
      sequence: i.sequence,
    })
  if (error) throw error
}
export async function removeMilestone(id: string) {
  const { error } = await requireSupabase()
    .from('programme_milestones')
    .update({ status: 'inactive' })
    .eq('id', id)
  if (error) throw error
}
export async function recordMilestone(milestoneId: string, enrolmentId: string, note: string) {
  const { error } = await requireSupabase().rpc('record_milestone', {
    p_milestone_id: milestoneId,
    p_enrolment_id: enrolmentId,
    p_note: note,
  })
  if (error) throw error
}
export async function myProgress() {
  const { data, error } = await requireSupabase().rpc('my_progress')
  if (error) throw error
  return data ?? []
}
export async function programmeProgress(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('programme_progress', { p_programme_id: programmeId })
  if (error) throw error
  return data ?? []
}

/** Weighted progress policy, exceptions and trends (proposed design PD-10.4). */
export async function getProgressPolicy(programmeId: string) {
  const { data, error } = await requireSupabase()
    .from('progress_policies')
    .select('w_courses, w_assessments, w_milestones')
    .eq('programme_id', programmeId)
    .maybeSingle()
  if (error) throw error
  return data
}
export async function setProgressPolicy(programmeId: string, c: number, a: number, m: number) {
  const { error } = await requireSupabase().rpc('set_progress_policy', {
    p_programme_id: programmeId,
    p_courses: c,
    p_assessments: a,
    p_milestones: m,
  })
  if (error) throw error
}
export async function clearProgressPolicy(programmeId: string) {
  const { error } = await requireSupabase().rpc('clear_progress_policy', { p_programme_id: programmeId })
  if (error) throw error
}
export async function programmeExceptions(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('programme_exceptions', { p_programme_id: programmeId })
  if (error) throw error
  return data ?? []
}
export async function takeProgressSnapshot() {
  const { data, error } = await requireSupabase().rpc('take_progress_snapshot')
  if (error) throw error
  return data
}
export async function programmeTrend(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('programme_trend', { p_programme_id: programmeId })
  if (error) throw error
  return data ?? []
}
export async function myProgressHistory() {
  const { data, error } = await requireSupabase().rpc('my_progress_history')
  if (error) throw error
  return data ?? []
}
export async function programmeProgressHistory(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('programme_progress_history', {
    p_programme_id: programmeId,
  })
  if (error) throw error
  return data ?? []
}

/** Progress worked out from the study material opened (Project Authority, 26 Dec 2026). */
export async function myStudyProgress() {
  const { data, error } = await requireSupabase().rpc('my_study_progress')
  if (error) throw error
  return data
}

export async function programmeStudyProgress(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('programme_study_progress', {
    p_programme_id: programmeId,
  })
  if (error) throw error
  return data
}
