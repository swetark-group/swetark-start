// STDP background jobs (M16). Proposed design PD-16.1.
// Two ways in:
//   * the daily schedule (pg_cron -> pg_net) sends the header x-cron-secret, checked against the Vault secret `cron_secret`
//   * a Super Administrator presses "Run now" in the app (a signed-in call; the database checks the permission)
// Jobs: student_id_card_cleanup (removes ID card photos 6 months after a decision), student_status_expiry_notice,
// scheduled_exports (saves the report copies people have scheduled; the database makes them, as each owner),
// session_reminders (reminds everyone with a booked place the day before a scheduled session, India time),
// subscription_invoices (drafts, never issues, the invoice for each new period of subscriptions switched to automatic),
// progress_snapshots (saves one progress snapshot per active or completed enrolment per day).
// The service-role key is used only here, on the server; it is never sent to the browser. A scheduled run does a job only if
// its switch is on. A manual run does the job asked for even if its switch is off, and is logged as manual.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const JOBS = [
  'student_id_card_cleanup',
  'student_status_expiry_notice',
  'scheduled_exports',
  'session_reminders',
  'subscription_invoices',
  'progress_snapshots',
] as const
const BUCKET = 'student-ids'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  let trigger: 'schedule' | 'manual'
  let userId: string | null = null

  const cron = req.headers.get('x-cron-secret')
  if (cron) {
    const { data } = await admin.rpc('background_cron_check', { p_secret: cron })
    if (data !== true) return json({ error: 'Not authorised' }, 401)
    trigger = 'schedule'
  } else {
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'Sign in first' }, 401)
    const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: auth } },
    })
    const { data: allowed } = await asCaller.rpc('background_jobs_can_run')
    if (allowed !== true) return json({ error: 'Only a Super Administrator can run jobs' }, 403)
    const { data: u } = await asCaller.auth.getUser()
    userId = u.user?.id ?? null
    trigger = 'manual'
  }

  let wanted: string[] = [...JOBS]
  if (trigger === 'manual') {
    const body = await req.json().catch(() => ({}))
    if (typeof body.job === 'string') {
      if (!(JOBS as readonly string[]).includes(body.job)) return json({ error: 'Unknown job' }, 400)
      wanted = [body.job]
    }
  }

  const results: { job: string; status: string; processed: number; message: string }[] = []
  for (const job of wanted) {
    if (trigger === 'schedule') {
      const { data: on } = await admin.rpc('background_job_enabled', { p_job: job })
      if (on !== true) continue
    }
    let status: 'ok' | 'error' = 'ok'
    let processed = 0
    let message = ''
    try {
      if (job === 'student_id_card_cleanup') {
        const { data: due, error } = await admin.rpc('student_id_cards_due', { p_limit: 100 })
        if (error) throw error
        const rows = (due ?? []) as { request_id: string; path: string }[]
        if (rows.length === 0) {
          message = 'No ID card photos were due.'
        } else {
          const { data: removed, error: rmErr } = await admin.storage
            .from(BUCKET)
            .remove(rows.map((r) => r.path))
          if (rmErr) throw rmErr
          const gone = new Set((removed ?? []).map((f: { name: string }) => f.name))
          // a file that is already missing counts as removed; a file that failed to delete is left for the next run
          const ids = rows.filter((r) => gone.has(r.path)).map((r) => r.request_id)
          const { data: n, error: markErr } = await admin.rpc('student_id_cards_mark_removed', { p_ids: ids })
          if (markErr) throw markErr
          processed = Number(n ?? 0)
          message = `Removed ${processed} ID card photo${processed === 1 ? '' : 's'}.`
        }
      } else if (job === 'scheduled_exports') {
        const { data: r, error } = await admin.rpc('scheduled_exports_run_due')
        if (error) throw error
        const made = Number((r as { made?: number } | null)?.made ?? 0)
        const failed = Number((r as { failed?: number } | null)?.failed ?? 0)
        processed = made
        if (failed > 0) status = 'error'
        message = `Saved ${made} report cop${made === 1 ? 'y' : 'ies'}${failed > 0 ? `; ${failed} could not be made (see the schedule)` : ''}.`
      } else if (job === 'subscription_invoices') {
        const { data: r, error } = await admin.rpc('subscription_invoices_run_due')
        if (error) throw error
        const made = Number((r as { made?: number } | null)?.made ?? 0)
        const failed = Number((r as { failed?: number } | null)?.failed ?? 0)
        processed = made
        if (failed > 0) status = 'error'
        message = `Drafted ${made} invoice${made === 1 ? '' : 's'}${failed > 0 ? `; ${failed} subscription${failed === 1 ? '' : 's'} could not be invoiced (see the subscription)` : ''}.`
      } else if (job === 'progress_snapshots') {
        const { data: r, error } = await admin.rpc('progress_snapshots_run_due')
        if (error) throw error
        const made = Number((r as { made?: number } | null)?.made ?? 0)
        processed = made
        message = `Saved ${made} progress snapshot${made === 1 ? '' : 's'}.`
      } else if (job === 'session_reminders') {
        const { data: r, error } = await admin.rpc('session_reminders_run_due')
        if (error) throw error
        const sessions = Number((r as { sessions?: number } | null)?.sessions ?? 0)
        const people = Number((r as { people?: number } | null)?.people ?? 0)
        processed = people
        message = `Reminded ${people} ${people === 1 ? 'person' : 'people'} about ${sessions} session${sessions === 1 ? '' : 's'}.`
      } else {
        const { data: n, error } = await admin.rpc('student_status_expiry_notices')
        if (error) throw error
        processed = Number(n ?? 0)
        message = `Told ${processed} student${processed === 1 ? '' : 's'} their status is ending soon.`
      }
    } catch (e) {
      status = 'error'
      message = (e instanceof Error ? e.message : 'The job failed').slice(0, 300)
    }
    await admin.rpc('background_job_record', {
      p_job: job,
      p_status: status,
      p_processed: processed,
      p_message: message,
      p_trigger: trigger,
      p_user: userId,
    })
    results.push({ job, status, processed, message })
  }
  return json({ trigger, results })
})
