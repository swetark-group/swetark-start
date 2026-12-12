import { requireSupabase } from '@/lib/supabase'
import type { Database, Json } from '@/types/database.types'

export type SystemSetting = Pick<
  Database['public']['Tables']['system_settings']['Row'],
  | 'key'
  | 'value'
  | 'description'
  | 'category'
  | 'value_type'
  | 'allowed_values'
  | 'is_sensitive'
  | 'updated_at'
>

export async function listSettings(): Promise<SystemSetting[]> {
  const { data, error } = await requireSupabase()
    .from('system_settings')
    .select('key, value, description, category, value_type, allowed_values, is_sensitive, updated_at')
    .order('category')
    .order('key')
  if (error) throw error
  return data
}

export async function setSetting(key: string, value: Json, reason: string): Promise<void> {
  const { error } = await requireSupabase().rpc('admin_set_setting', {
    p_key: key,
    p_value: value,
    p_reason: reason,
  })
  if (error) throw error
}

/** Change history of one setting, from the append-only audit trail. */
export async function listSettingHistory(key: string) {
  const { data, error } = await requireSupabase()
    .from('audit_events')
    .select('id, occurred_at, actor_id, action, old_data, new_data, change_reason')
    .eq('table_name', 'system_settings')
    .eq('record_id', key)
    .order('occurred_at', { ascending: false })
    .limit(25)
  if (error) throw error
  return data
}
export type SettingHistoryRow = Awaited<ReturnType<typeof listSettingHistory>>[number]
