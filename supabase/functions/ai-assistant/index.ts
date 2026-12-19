// STDP study assistant (M14). Proposed design PD-14.1.
// Calls Claude (Anthropic) or ChatGPT (OpenAI). Keys exist ONLY as Supabase secrets:
//   ANTHROPIC_API_KEY, OPENAI_API_KEY, OPENAI_MODEL (required for ChatGPT), ANTHROPIC_MODEL (optional).
// If a key is missing this function says so and returns no answer. It never invents one.
// Only the participant's question is sent to the provider: no name, record, document or score.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const SYSTEM =
  'You are a study assistant for SWETARK START (Swetark Talent Advancement, Recruitment & Transformation), a professional learning programme covering ' +
  "business, finance, technology and career skills. Give short, plain explanations. You have no access to the learner's " +
  'records, scores or documents. If you are unsure, say so. Do not give legal, tax or investment advice, and never claim ' +
  'to be an assessor or to certify anything. Do not ask for personal or confidential information.'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

async function askClaude(question: string): Promise<string> {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) throw new Error('not_configured')
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5',
      max_tokens: 700,
      system: SYSTEM,
      messages: [{ role: 'user', content: question }],
    }),
  })
  if (!res.ok) throw new Error(`provider_${res.status}`)
  const data = await res.json()
  const text = (data.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('\n')
  if (!text) throw new Error('empty_answer')
  return text
}

async function askChatGpt(question: string): Promise<string> {
  const key = Deno.env.get('OPENAI_API_KEY')
  const model = Deno.env.get('OPENAI_MODEL')
  if (!key || !model) throw new Error('not_configured')
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      max_completion_tokens: 700,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: question },
      ],
    }),
  })
  if (!res.ok) throw new Error(`provider_${res.status}`)
  const data = await res.json()
  const text = data.choices?.[0]?.message?.content
  if (!text) throw new Error('empty_answer')
  return text
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const auth = req.headers.get('Authorization')
  if (!auth) return json({ error: 'Sign in first' }, 401)
  // The caller's own token: every database check below runs as that person.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })

  let provider = ''
  let question = ''
  try {
    const body = await req.json()
    provider = String(body.provider ?? '')
    question = String(body.question ?? '').trim()
  } catch {
    return json({ error: 'Invalid request' }, 400)
  }

  const { data: requestId, error: gate } = await supabase.rpc('ai_begin_request', {
    p_provider: provider,
    p_chars: question.length,
  })
  if (gate) {
    const status = gate.code === '42501' ? 403 : gate.code === '54000' ? 429 : 400
    return json({ error: gate.message }, status)
  }

  try {
    const answer = provider === 'claude' ? await askClaude(question) : await askChatGpt(question)
    await supabase.rpc('ai_finish_request', { p_id: requestId, p_outcome: 'ok' })
    return json({ answer, provider })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'error'
    const notConfigured = msg === 'not_configured'
    await supabase.rpc('ai_finish_request', {
      p_id: requestId,
      p_outcome: notConfigured ? 'not_configured' : 'error',
    })
    return notConfigured
      ? json(
          {
            error: 'This assistant has not been switched on yet. An administrator must add its key.',
            code: 'not_configured',
          },
          503,
        )
      : json(
          {
            error: 'The assistant could not answer just now. Please try again later.',
            code: 'provider_error',
          },
          502,
        )
  }
})
