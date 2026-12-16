import { requireSupabase } from '@/lib/supabase'

export type ApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface MyApproval {
  status: ApprovalStatus
  note: string | null
}

/** The signed-in person's own profile approval (they can read their own row only). */
export async function getMyApproval(userId: string): Promise<MyApproval> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('approval_status, approval_note')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return { status: (data?.approval_status ?? 'pending') as ApprovalStatus, note: data?.approval_note ?? null }
}

export async function listProfileApprovals(status: ApprovalStatus | null) {
  const { data, error } = await requireSupabase().rpc('list_profile_approvals', {
    p_status: status ?? undefined,
  })
  if (error) throw error
  return data ?? []
}

export async function reviewProfile(userId: string, approve: boolean, note: string) {
  const { error } = await requireSupabase().rpc('review_profile', {
    p_user_id: userId,
    p_approve: approve,
    p_note: note.trim() || undefined,
  })
  if (error) throw error
}
