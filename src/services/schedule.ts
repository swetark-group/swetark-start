import { requireSupabase } from '@/lib/supabase'

export type SessionMode = 'online' | 'in_person' | 'hybrid'
export const MODE_LABEL: Record<SessionMode, string> = {
  online: 'Online',
  in_person: 'In person',
  hybrid: 'Hybrid',
}

export async function listSessions() {
  const { data, error } = await requireSupabase()
    .from('course_sessions')
    .select(
      'id, course_id, starts_at, ends_at, mode, location, facilitator_id, capacity, status, cancel_reason',
    )
    .order('starts_at')
  if (error) throw error
  return data
}
export type SessionRow = Awaited<ReturnType<typeof listSessions>>[number]

export async function createSession(i: {
  course_id: string
  starts_at: string
  ends_at: string
  mode: SessionMode
  location?: string
  facilitator_id?: string
  capacity?: number
}) {
  const { error } = await requireSupabase()
    .from('course_sessions')
    .insert({
      course_id: i.course_id,
      starts_at: new Date(i.starts_at).toISOString(),
      ends_at: new Date(i.ends_at).toISOString(),
      mode: i.mode,
      location: i.location?.trim() || null,
      facilitator_id: i.facilitator_id || null,
      capacity: i.capacity ?? null,
    })
  if (error) throw error
}

export async function cancelSession(id: string, reason: string) {
  const { error } = await requireSupabase()
    .from('course_sessions')
    .update({ status: 'cancelled', cancel_reason: reason.trim() })
    .eq('id', id)
  if (error) throw error
}

export async function listPathways() {
  const { data, error } = await requireSupabase()
    .from('learning_pathways')
    .select('id, code, name, description, status')
    .order('code')
  if (error) throw error
  return data
}

export async function createPathway(i: { code: string; name: string; description?: string }) {
  const { error } = await requireSupabase()
    .from('learning_pathways')
    .insert({
      code: i.code.trim().toUpperCase(),
      name: i.name.trim(),
      description: i.description?.trim() || null,
    })
  if (error) throw error
}

export async function setPathwayStatus(id: string, status: 'draft' | 'published' | 'retired') {
  const { error } = await requireSupabase().from('learning_pathways').update({ status }).eq('id', id)
  if (error) throw error
}

export async function listPathwaySteps() {
  const { data, error } = await requireSupabase()
    .from('pathway_steps')
    .select('id, pathway_id, programme_id, sequence, status')
    .eq('status', 'active')
    .order('sequence')
  if (error) throw error
  return data
}

export async function addPathwayStep(pathwayId: string, programmeId: string, sequence: number) {
  const { error } = await requireSupabase()
    .from('pathway_steps')
    .insert({ pathway_id: pathwayId, programme_id: programmeId, sequence })
  if (error) throw error
}

export async function removePathwayStep(id: string) {
  const { error } = await requireSupabase().from('pathway_steps').update({ status: 'inactive' }).eq('id', id)
  if (error) throw error
}

export async function myPathways() {
  const { data, error } = await requireSupabase().rpc('my_pathways')
  if (error) throw error
  return data ?? []
}

export const STEP_LABEL: Record<string, string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  requested: 'Requested',
  not_started: 'Not started',
}

export async function listBookings() {
  const { data, error } = await requireSupabase()
    .from('session_bookings')
    .select('id, session_id, participant_id, status, attendance')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function sessionSeats() {
  const { data, error } = await requireSupabase().rpc('session_seats')
  if (error) throw error
  return new Map((data ?? []).map((r) => [r.session_id, Number(r.booked)]))
}

export async function bookSession(sessionId: string) {
  const { error } = await requireSupabase().rpc('book_session', { p_session_id: sessionId })
  if (error) throw error
}

export async function cancelBooking(bookingId: string) {
  const { error } = await requireSupabase().rpc('cancel_booking', { p_booking_id: bookingId })
  if (error) throw error
}

export async function markAttendance(bookingId: string, present: boolean) {
  const { error } = await requireSupabase().rpc('mark_attendance', {
    p_booking_id: bookingId,
    p_present: present,
  })
  if (error) throw error
}

// ---- waiting list (proposed design PD-05.5)
export async function listMyWaitlist() {
  const { data, error } = await requireSupabase()
    .from('session_waitlist')
    .select('id, session_id, participant_id, status')
    .eq('status', 'waiting')
  if (error) throw error
  return data
}
export async function joinWaitlist(sessionId: string) {
  const { error } = await requireSupabase().rpc('join_waitlist', { p_session_id: sessionId })
  if (error) throw error
}
export async function leaveWaitlist(entryId: string) {
  const { error } = await requireSupabase().rpc('leave_waitlist', { p_entry_id: entryId })
  if (error) throw error
}

// ---- session reminders (proposed design PD-05.6)
export async function sendSessionReminders(sessionId: string) {
  const { data, error } = await requireSupabase().rpc('send_session_reminders', { p_session_id: sessionId })
  if (error) throw error
  return data
}
