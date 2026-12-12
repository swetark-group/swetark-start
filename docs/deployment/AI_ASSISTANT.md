# Study assistant (Claude and ChatGPT) — switching it on

Status: code deployed to `stdp-dev` (Edge Function `ai-assistant`, migration 0023). **Not tested with a live provider** and **off until keys are added**. Design PD-14.1 is proposed, not an approved numbered decision.

## What it does and does not do

- Participant asks a question; the function sends ONLY that question (plus a fixed instruction) to Claude or ChatGPT.
- Never sent: name, e-mail, scores, documents, passport records.
- Off while the person has a live exam attempt. 30 questions per person per day (`private.ai_daily_cap()`).
- Questions and answers are not stored. Stored: who, which provider, length, outcome.
- It makes no decisions about people. Assessment, verification and certification stay human.

## Keys (you create them; never put them in the repo, a `VITE_` variable or chat)

Supabase dashboard → Edge Functions → Secrets (or `npx supabase secrets set`):

- `ANTHROPIC_API_KEY` — from console.anthropic.com. Optional `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`).
- `OPENAI_API_KEY` and `OPENAI_MODEL` — from platform.openai.com. ChatGPT stays off until BOTH exist (the model name is deliberately not guessed).
  Both providers bill per use. Set a monthly spend limit in each provider's console.
