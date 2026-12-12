import { requireSupabase } from '@/lib/supabase'

export async function listFrameworks() {
  const { data, error } = await requireSupabase()
    .from('competency_frameworks')
    .select('id, code, name, description, status, job_role_id')
    .order('code')
  if (error) throw error
  return data
}
export type Framework = Awaited<ReturnType<typeof listFrameworks>>[number]

export async function createFramework(input: {
  code: string
  name: string
  description?: string
  job_role_id?: string
}) {
  const { error } = await requireSupabase()
    .from('competency_frameworks')
    .insert({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      description: input.description?.trim() || null,
      job_role_id: input.job_role_id || null,
    })
  if (error) throw error
}

export async function setFrameworkStatus(id: string, status: 'draft' | 'active' | 'retired') {
  const { error } = await requireSupabase().from('competency_frameworks').update({ status }).eq('id', id)
  if (error) throw error
}

export async function listRequirements(frameworkId: string) {
  const { data, error } = await requireSupabase()
    .from('competency_requirements')
    .select('id, skill_id, required_level, weight, status')
    .eq('framework_id', frameworkId)
    .eq('status', 'active')
  if (error) throw error
  return data
}

export async function addRequirement(frameworkId: string, skillId: string, level: number, weight: number) {
  const { error } = await requireSupabase()
    .from('competency_requirements')
    .insert({ framework_id: frameworkId, skill_id: skillId, required_level: level, weight })
  if (error) throw error
}

export async function updateRequirement(
  id: string,
  patch: { required_level?: number; weight?: number; status?: 'inactive' },
) {
  const { error } = await requireSupabase().from('competency_requirements').update(patch).eq('id', id)
  if (error) throw error
}

export async function getGaps(frameworkId: string) {
  const { data, error } = await requireSupabase().rpc('my_competency_gaps', { p_framework_id: frameworkId })
  if (error) throw error
  return data
}

export async function setSkillLevel(skillRowId: string, level: number) {
  const { error } = await requireSupabase().rpc('set_skill_level', {
    p_skill_row_id: skillRowId,
    p_level: level,
  })
  if (error) throw error
}
