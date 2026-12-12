import { requireSupabase } from '@/lib/supabase'

/* ------------------------------------------------------------ notifications */

export async function listNotifications(limit = 50) {
  const { data, error } = await requireSupabase()
    .from('notifications')
    .select('id, kind, title, body, link, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data
}
export type NotificationRow = Awaited<ReturnType<typeof listNotifications>>[number]

export async function countUnreadNotifications(): Promise<number> {
  const { count, error } = await requireSupabase()
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null)
  if (error) throw error
  return count ?? 0
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null)
  if (error) throw error
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await requireSupabase().rpc('mark_all_notifications_read')
  if (error) throw error
}

/* ------------------------------------------------------------ invitations */

export async function listInvitations(organisationId: string) {
  const { data, error } = await requireSupabase()
    .from('organisation_invitations')
    .select(
      'id, email, status, note, expires_at, created_at, accepted_at, revoke_reason, role:roles ( id, name )',
    )
    .eq('organisation_id', organisationId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}
export type InvitationRow = Awaited<ReturnType<typeof listInvitations>>[number]

export async function invitePerson(organisationId: string, email: string, roleId: string, note?: string) {
  const { data, error } = await requireSupabase().rpc('invite_person', {
    p_organisation_id: organisationId,
    p_email: email,
    p_role_id: roleId,
    p_note: note ?? undefined,
  })
  if (error) throw error
  return data
}

export async function revokeInvitation(id: string, reason: string): Promise<void> {
  const { error } = await requireSupabase().rpc('revoke_invitation', {
    p_invitation_id: id,
    p_reason: reason,
  })
  if (error) throw error
}

/* ------------------------------------------------------------ approvals */

export async function listApprovals() {
  const { data, error } = await requireSupabase()
    .from('approval_requests')
    .select(
      'id, type_code, organisation_id, payload, justification, status, requested_by, decided_by, decided_at, decision_reason, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}
export type ApprovalRow = Awaited<ReturnType<typeof listApprovals>>[number]

export async function requestRoleAssignment(membershipId: string, roleId: string, justification: string) {
  const { error } = await requireSupabase().rpc('request_role_assignment', {
    p_membership_id: membershipId,
    p_role_id: roleId,
    p_justification: justification,
  })
  if (error) throw error
}

export async function decideApproval(id: string, approve: boolean, reason: string): Promise<void> {
  const { error } = await requireSupabase().rpc('decide_approval', {
    p_request_id: id,
    p_approve: approve,
    p_reason: reason,
  })
  if (error) throw error
}

export async function cancelApproval(id: string): Promise<void> {
  const { error } = await requireSupabase().rpc('cancel_approval', { p_request_id: id })
  if (error) throw error
}

/* ------------------------------------------------------------ orphan clean-up */

export async function listOrphanUploads(minAgeHours: number) {
  const { data, error } = await requireSupabase().rpc('list_orphan_uploads', { p_min_age_hours: minAgeHours })
  if (error) throw error
  return data
}
export type OrphanRow = Awaited<ReturnType<typeof listOrphanUploads>>[number]

/** Logs the request in the database, then removes the files through the Storage API. */
export async function cleanUpOrphans(bucket: string, paths: string[], reason: string): Promise<number> {
  const supabase = requireSupabase()
  const { data, error } = await supabase.rpc('prepare_orphan_cleanup', {
    p_bucket: bucket,
    p_paths: paths,
    p_reason: reason,
  })
  if (error) throw error
  const approved = data ?? []
  const { data: removed, error: removeError } = await supabase.storage.from(bucket).remove(approved)
  if (removeError) throw removeError
  return removed?.length ?? 0
}
