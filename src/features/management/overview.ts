import { requireSupabase } from '@/lib/supabase'

export async function overview() {
  const { data, error } = await requireSupabase().rpc('management_overview')
  if (error) throw error
  return data ?? []
}

export const fmt = (value: number, unit: string) =>
  /^[A-Z]{3}$/.test(unit)
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: unit }).format(value)
    : new Intl.NumberFormat('en-IN').format(value)
