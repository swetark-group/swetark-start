-- =============================================================================
-- Migration 0023 — AI study assistant guard rails (M14)
-- Proposed design PD-14.1 (NOT an approved numbered decision; needs Project Authority approval of the wording).
--   The assistant itself runs in the Edge Function `ai-assistant` (Claude or ChatGPT, keys held only as Supabase secrets).
--   The database decides WHETHER a request may be made: signed-in participant, no live exam attempt, daily cap.
--   Question text and answers are NOT stored; only who asked, which provider, how long, and the outcome.
-- =============================================================================
create table public.ai_requests (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete restrict,
  provider       text not null check (provider in ('claude', 'chatgpt')),
  question_chars integer not null check (question_chars between 1 and 2000),
  outcome        text not null default 'started' check (outcome in ('started', 'ok', 'error', 'not_configured')),
  created_at     timestamptz not null default now()
);
create index ai_requests_user_created_idx on public.ai_requests (user_id, created_at desc);

alter table public.ai_requests enable row level security;
revoke all on public.ai_requests from anon, authenticated;
grant select on public.ai_requests to authenticated;
create policy ai_requests_own_read on public.ai_requests for select to authenticated
  using (user_id = (select auth.uid()));

-- Daily cap per person (cost control). A change needs a new migration.
create or replace function private.ai_daily_cap() returns integer
language sql immutable set search_path = '' as $$ select 30 $$;

create or replace function public.ai_begin_request(p_provider text, p_chars integer)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active') then
    raise exception 'Your account is not active' using errcode = '42501';
  end if;
  if not private.has_permission('learning.enrol', null) then
    raise exception 'The assistant is for programme participants' using errcode = '42501';
  end if;
  if p_provider is null or p_provider not in ('claude', 'chatgpt') then
    raise exception 'Unknown assistant' using errcode = '22023';
  end if;
  if p_chars is null or p_chars < 1 or p_chars > 2000 then
    raise exception 'Questions must be 1 to 2000 characters' using errcode = '22023';
  end if;
  -- Exam integrity: no assistant while an exam is running.
  if exists (select 1 from public.exam_attempts a
              where a.participant_id = auth.uid() and a.status = 'in_progress'
                and (a.expires_at is null or a.expires_at > now())) then
    raise exception 'The assistant is switched off while an exam is in progress' using errcode = 'P0001';
  end if;
  if (select count(*) from public.ai_requests r where r.user_id = auth.uid() and r.created_at > now() - interval '24 hours')
       >= private.ai_daily_cap() then
    raise exception 'Daily assistant limit reached. Try again tomorrow.' using errcode = '54000';
  end if;
  insert into public.ai_requests (user_id, provider, question_chars) values (auth.uid(), p_provider, p_chars)
    returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.ai_finish_request(p_id uuid, p_outcome text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_outcome is null or p_outcome not in ('ok', 'error', 'not_configured') then
    raise exception 'Unknown outcome' using errcode = '22023';
  end if;
  update public.ai_requests set outcome = p_outcome
   where id = p_id and user_id = auth.uid() and outcome = 'started';
end;
$$;

revoke execute on function public.ai_begin_request(text, integer), public.ai_finish_request(uuid, text) from public, anon;
grant execute on function public.ai_begin_request(text, integer), public.ai_finish_request(uuid, text) to authenticated;
revoke execute on function private.ai_daily_cap() from public, anon;
grant execute on function private.ai_daily_cap() to authenticated;
