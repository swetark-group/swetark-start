import { requireSupabase } from '@/lib/supabase'

/** Names of people the caller is allowed to see; others fall back to a generic label in the UI. */
export async function listPeopleNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const { data, error } = await requireSupabase().from('profiles').select('id, full_name').in('id', unique)
  if (error) throw error
  return new Map((data ?? []).map((p) => [p.id, p.full_name]))
}
