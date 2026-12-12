import { requireSupabase } from '@/lib/supabase'
import type { ProfileValues } from '@/features/auth/schemas'

export async function updateMyProfile(userId: string, values: ProfileValues) {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .update({ full_name: values.full_name, phone: values.phone })
    .eq('id', userId)
    .select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error('Your profile could not be updated.')
}

export async function getMyProfileName(userId: string): Promise<string> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data?.full_name ?? 'Participant'
}
