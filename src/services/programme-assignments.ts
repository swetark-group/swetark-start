import { requireSupabase } from '@/lib/supabase'

const client = () => requireSupabase()

export async function programmeAdminOverview() {
  const { data, error } = await client().rpc('programme_admin_overview')
  if (error) throw error
  return data
}
export type AssignmentRow = Awaited<ReturnType<typeof programmeAdminOverview>>[number]

export async function assignProgramme(userId: string, programmeId: string) {
  const { error } = await client().rpc('assign_programme', { p_user: userId, p_programme: programmeId })
  if (error) throw error
}

export async function endProgrammeAssignment(id: string) {
  const { error } = await client().rpc('end_programme_assignment', { p_id: id })
  if (error) throw error
}

export async function myProgrammeAssignments() {
  const { data, error } = await client().rpc('my_programme_assignments')
  if (error) throw error
  return data
}

/** Every programme, for the assignment choice (a Super Administrator reads all of them). */
export async function listAllProgrammes() {
  const { data, error } = await client().from('programmes').select('id, code, name, status').order('name')
  if (error) throw error
  return data
}
