import { FunctionsHttpError } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'

export const JOB_LABEL: Record<string, string> = {
  student_id_card_cleanup: 'Remove ID card photos',
  student_status_expiry_notice: 'Student status ending notices',
  scheduled_exports: 'Scheduled report exports',
  session_reminders: 'Session reminders',
  subscription_invoices: 'Subscription draft invoices',
  progress_snapshots: 'Daily progress snapshots',
}

export async function listBackgroundJobs() {
  const { data, error } = await requireSupabase().from('background_jobs').select('*').order('job_key')
  if (error) throw error
  return data
}

export async function listJobRuns() {
  const { data, error } = await requireSupabase()
    .from('background_job_runs')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(30)
  if (error) throw error
  return data
}

export async function idCardsDueCount(): Promise<number> {
  const { data, error } = await requireSupabase().rpc('student_id_cards_due_count')
  if (error) throw error
  return Number(data ?? 0)
}

export async function sessionRemindersDueCount(): Promise<number> {
  const { data, error } = await requireSupabase().rpc('session_reminders_due_count')
  if (error) throw error
  return Number(data ?? 0)
}

export async function subscriptionInvoicesDueCount(): Promise<number> {
  const { data, error } = await requireSupabase().rpc('subscription_invoices_due_count')
  if (error) throw error
  return Number(data ?? 0)
}

export async function setJobEnabled(job: string, enabled: boolean) {
  const { error } = await requireSupabase().rpc('set_background_job_enabled', {
    p_job: job,
    p_enabled: enabled,
  })
  if (error) throw error
}

export async function runJobNow(
  job: string,
): Promise<{ status: string; processed: number; message: string }> {
  const { data, error } = await requireSupabase().functions.invoke<{
    results: { job: string; status: string; processed: number; message: string }[]
  }>('run-jobs', { body: { job } })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const body = (await error.context.json()) as { error?: string }
        if (body.error) throw new Error(body.error)
      } catch (e) {
        if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e
      }
    }
    throw new Error('The job could not be run right now.')
  }
  const r = data?.results?.[0]
  if (!r) throw new Error('The job did not report a result.')
  return r
}
