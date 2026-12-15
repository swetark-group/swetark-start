import { requireSupabase } from '@/lib/supabase'

/** Ask for student status (courses marked "free for students" then become free). An administrator decides. */
export async function requestStudentStatus(institution: string, details: string) {
  const { error } = await requireSupabase().rpc('request_student_status', {
    p_institution: institution.trim(),
    p_details: details.trim() || undefined,
  })
  if (error) throw error
}

/** The signed-in person's own requests, newest first. */
export async function myStudentRequests() {
  const { data, error } = await requireSupabase()
    .from('student_requests')
    .select('id, institution, details, status, decision_note, created_at, decided_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Everything the administrator may review (their own requests are included; the database refuses self-approval). */
export async function listStudentRequests() {
  const { data, error } = await requireSupabase()
    .from('student_requests')
    .select('id, user_id, institution, details, status, decision_note, created_at, decided_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function reviewStudentRequest(id: string, approve: boolean, note: string) {
  const { error } = await requireSupabase().rpc('review_student_request', {
    p_request_id: id,
    p_approve: approve,
    p_note: note.trim() || undefined,
  })
  if (error) throw error
}
