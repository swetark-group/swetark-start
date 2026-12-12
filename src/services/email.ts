import { FunctionsHttpError } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'

export async function getMyEmailCopy(userId: string): Promise<boolean> {
  const { data, error } = await requireSupabase()
    .from('email_settings')
    .select('copy_enabled')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data?.copy_enabled ?? true
}

export async function setMyEmailCopy(enabled: boolean) {
  const { error } = await requireSupabase().rpc('set_my_email_copy', { p_enabled: enabled })
  if (error) throw error
}

export async function emailQueueSummary() {
  const { data, error } = await requireSupabase().rpc('email_queue_summary')
  if (error) throw error
  return data ?? []
}

export async function recentEmailProblems() {
  const { data, error } = await requireSupabase()
    .from('email_outbox')
    .select('id, status, attempts, last_error, created_at')
    .in('status', ['failed', 'queued'])
    .not('last_error', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data
}

export async function sendQueuedEmails(): Promise<{ sent: number; failed: number }> {
  const { data, error } = await requireSupabase().functions.invoke<{ sent: number; failed: number }>(
    'send-emails',
    {
      body: {},
    },
  )
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const body = (await error.context.json()) as { error?: string }
        if (body.error) throw new Error(body.error)
      } catch (e) {
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e
      }
    }
    throw new Error('E-mail sending is not available right now.')
  }
  return data ?? { sent: 0, failed: 0 }
}
