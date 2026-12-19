// STDP e-mail sender (M01). Proposed design PD-01.2. Provider: Resend.
// Secrets (Supabase dashboard, never in the repo or a VITE_ variable):
//   RESEND_API_KEY, RESEND_FROM (e.g. "STDP <no-reply@yourdomain>"), APP_URL (e.g. https://swetark-stdp.netlify.app)
// Only a signed-in person with the automation.run permission can trigger sending. Nothing runs in the background.
// If a secret is missing, nothing is sent and the response says so.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const MAX_BATCH = 50
const MAX_ATTEMPTS = 3

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)
  const auth = req.headers.get('Authorization')
  if (!auth) return json({ error: 'Sign in first' }, 401)

  const asCaller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data: allowed } = await asCaller.rpc('email_can_send')
  if (allowed !== true) return json({ error: 'Not authorised to send e-mails' }, 403)

  const key = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('RESEND_FROM')
  const appUrl = (Deno.env.get('APP_URL') ?? '').replace(/\/$/, '')
  if (!key || !from || !appUrl) {
    return json(
      {
        error: 'E-mail sending has not been switched on yet. Add RESEND_API_KEY, RESEND_FROM and APP_URL.',
        code: 'not_configured',
      },
      503,
    )
  }

  // Server-side access to the outbox and addresses. This key never leaves this function.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const cutoff = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  await admin
    .from('email_outbox')
    .update({ status: 'skipped', last_error: 'Older than 48 hours' })
    .eq('status', 'queued')
    .lt('created_at', cutoff)

  const { data: rows, error } = await admin
    .from('email_outbox')
    .select('id, attempts, notification:notifications(title, body, link), profile:profiles(email)')
    .eq('status', 'queued')
    .order('created_at')
    .limit(MAX_BATCH)
  if (error) return json({ error: 'Could not read the queue' }, 500)

  let sent = 0
  let failed = 0
  for (const r of rows ?? []) {
    const n = Array.isArray(r.notification) ? r.notification[0] : r.notification
    const p = Array.isArray(r.profile) ? r.profile[0] : r.profile
    if (!n || !p?.email) {
      await admin
        .from('email_outbox')
        .update({ status: 'skipped', last_error: 'No address or notification' })
        .eq('id', r.id)
      continue
    }
    const text =
      `${n.title}\n\n${n.body ?? ''}\n\n` +
      (n.link ? `Open: ${appUrl}${n.link}\n\n` : '') +
      'You receive this e-mail because of your SWETARK START notification settings. You can turn e-mail copies off on the Notifications page.'
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [p.email], subject: n.title, text }),
      })
      if (!res.ok) throw new Error(`Resend answered ${res.status}`)
      await admin
        .from('email_outbox')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          attempts: r.attempts + 1,
          last_error: null,
        })
        .eq('id', r.id)
      sent++
    } catch (e) {
      const attempts = r.attempts + 1
      await admin
        .from('email_outbox')
        .update({
          attempts,
          status: attempts >= MAX_ATTEMPTS ? 'failed' : 'queued',
          last_error: (e instanceof Error ? e.message : 'error').slice(0, 250),
        })
        .eq('id', r.id)
      failed++
    }
  }
  return json({ sent, failed })
})
