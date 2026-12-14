import { requireSupabase } from '@/lib/supabase'

/** Partner workspace: nominations and joint programmes (proposed design PD-07.3). */
export type Contribution = 'co_delivered' | 'accredited' | 'sponsored'
export const CONTRIBUTION_LABEL: Record<Contribution, string> = {
  co_delivered: 'Co-delivered',
  accredited: 'Accredited',
  sponsored: 'Sponsored',
}

export async function listNominations() {
  const { data, error } = await requireSupabase()
    .from('partner_nominations')
    .select('id, partnership_id, programme_id, participant_id, status, decision_reason, created_at')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export type Nomination = Awaited<ReturnType<typeof listNominations>>[number]

export async function nominateParticipant(partnershipId: string, programmeId: string, email: string) {
  const { error } = await requireSupabase().rpc('nominate_participant', {
    p_partnership_id: partnershipId,
    p_programme_id: programmeId,
    p_email: email,
  })
  if (error) throw error
}
export async function decideNomination(id: string, accept: boolean, reason: string) {
  const { error } = await requireSupabase().rpc('decide_nomination', {
    p_nomination_id: id,
    p_accept: accept,
    p_reason: reason,
  })
  if (error) throw error
}
export async function withdrawNomination(id: string) {
  const { error } = await requireSupabase().rpc('withdraw_nomination', { p_nomination_id: id })
  if (error) throw error
}
export async function partnerOutcomes() {
  const { data, error } = await requireSupabase().rpc('partner_nomination_outcomes')
  if (error) throw error
  return new Map((data ?? []).map((r) => [r.nomination_id, r]))
}
export async function listJointProgrammes(partnershipId: string) {
  const { data, error } = await requireSupabase()
    .from('partnership_programmes')
    .select('id, programme_id, contribution')
    .eq('partnership_id', partnershipId)
    .eq('status', 'active')
  if (error) throw error
  return data
}
export async function setContribution(linkId: string, contribution: Contribution) {
  const { error } = await requireSupabase()
    .from('partnership_programmes')
    .update({ contribution })
    .eq('id', linkId)
  if (error) throw error
}

export async function partnerReport() {
  const { data, error } = await requireSupabase().rpc('partner_report')
  if (error) throw error
  return data ?? []
}
