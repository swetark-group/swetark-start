import { requireSupabase } from '@/lib/supabase'

export const ID_BUCKET = 'student-ids'
export const MAX_ID_BYTES = 5 * 1024 * 1024
const ID_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export function checkIdCard(file: File): string | null {
  if (!ID_TYPES.includes(file.type)) return 'Upload the ID card as a JPG, PNG, WEBP or PDF file.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_ID_BYTES) return 'The ID card file is larger than 5 MB.'
  return null
}

/** <user>/<timestamp>-<safe name>: always the uploader's own folder, always a new path. */
export function buildIdCardPath(userId: string, fileName: string, now = Date.now()) {
  const safe =
    fileName
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(-80) || 'id-card'
  return `${userId}/${now}-${safe}`
}

/** Ask for student status with the institution, the course and a photo or scan of the ID card. An administrator decides. */
export async function requestStudentStatus(i: { institution: string; course: string; idCard: File }) {
  const problem = checkIdCard(i.idCard)
  if (problem) throw new Error(problem)
  const sb = requireSupabase()
  const { data: auth } = await sb.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('Sign in first.')
  const path = buildIdCardPath(uid, i.idCard.name)
  const { error: upErr } = await sb.storage
    .from(ID_BUCKET)
    .upload(path, i.idCard, { upsert: false, contentType: i.idCard.type, cacheControl: 'private, max-age=0' })
  if (upErr) throw upErr
  const { error } = await sb.rpc('request_student_status', {
    p_institution: i.institution.trim(),
    p_course: i.course.trim(),
    p_id_path: path,
    p_id_name: i.idCard.name.slice(0, 200),
    p_id_size: i.idCard.size,
  })
  if (error) throw error
}

/** The signed-in person's own requests, newest first. */
export async function myStudentRequests(userId: string) {
  const { data, error } = await requireSupabase()
    .from('student_requests')
    .select('id, institution, course, status, decision_note, created_at, decided_at, id_card_removed_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Everything the administrator may review (their own requests are included; the database refuses self-approval). */
export async function listStudentRequests() {
  const { data, error } = await requireSupabase()
    .from('student_requests')
    .select(
      'id, user_id, institution, course, id_card_path, id_card_name, id_card_removed_at, status, decision_note, created_at, decided_at',
    )
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** A short-lived link to the ID card, for the person who uploaded it or a reviewing administrator. */
export async function idCardUrl(path: string): Promise<string> {
  const { data, error } = await requireSupabase().storage.from(ID_BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

export async function reviewStudentRequest(id: string, approve: boolean, note: string) {
  const { error } = await requireSupabase().rpc('review_student_request', {
    p_request_id: id,
    p_approve: approve,
    p_note: note.trim() || undefined,
  })
  if (error) throw error
}

/** Whether the signed-in person is a student now, until when, and whether they may send a renewal (last 30 days or ended). */
export async function myStudentStatus() {
  const { data, error } = await requireSupabase().rpc('my_student_status')
  if (error) throw error
  const row = data?.[0]
  return {
    isStudent: row?.is_student ?? false,
    validUntil: row?.valid_until ?? null,
    canRenew: row?.can_renew ?? true,
  }
}
