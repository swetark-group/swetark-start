-- =============================================================================
-- Migration 0025 — M01 e-mail copies of notifications (provider: Resend, chosen by the Project Authority)
-- Proposed design PD-01.2 (NOT an approved numbered decision).
--   Every in-app notification may also be queued as an e-mail. Nothing is sent from the database: an administrator
--   with automation.run presses "Send queued e-mails", which calls the Edge Function `send-emails` (RESEND_API_KEY
--   held only as a Supabase secret). Queued items older than 48 hours are skipped, so switching the provider on
--   later does not send a flood of old messages. Each person can turn their e-mail copies off.
-- =============================================================================
create table public.email_settings (
  user_id      uuid primary key references public.profiles (id) on delete restrict,
  copy_enabled boolean not null default true,
  updated_at   timestamptz not null default now()
);

create type public.email_status as enum ('queued', 'sent', 'failed', 'skipped');

create table public.email_outbox (
  id              uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications (id) on delete restrict,
  user_id         uuid not null references public.profiles (id) on delete restrict,
  status          public.email_status not null default 'queued',
  attempts        smallint not null default 0,
  last_error      text check (last_error is null or char_length(last_error) <= 300),
  created_at      timestamptz not null default now(),
  sent_at         timestamptz
);
create index email_outbox_status_idx on public.email_outbox (status, created_at);
create index email_outbox_user_idx on public.email_outbox (user_id);

alter table public.email_settings enable row level security;
alter table public.email_outbox enable row level security;
revoke all on public.email_settings, public.email_outbox from anon, authenticated;
grant select on public.email_settings to authenticated;
grant select on public.email_outbox to authenticated;
create policy email_settings_own on public.email_settings for select to authenticated
  using (user_id = (select auth.uid()));
create policy email_outbox_admin_read on public.email_outbox for select to authenticated
  using (private.has_permission('automation.run', null));

-- Notifications now also queue an e-mail copy (unless the person opted out or has no address).
create or replace function private.notify(
  p_user uuid, p_kind text, p_title text, p_body text default null, p_link text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, kind, title, body, link)
  select p_user, p_kind, left(p_title, 200), left(p_body, 1000), p_link
  where exists (select 1 from public.profiles p where p.id = p_user and p.account_status = 'active')
  returning id into v_id;
  if v_id is not null
     and coalesce((select s.copy_enabled from public.email_settings s where s.user_id = p_user), true)
     and exists (select 1 from public.profiles p where p.id = p_user and p.email is not null) then
    insert into public.email_outbox (notification_id, user_id) values (v_id, p_user);
  end if;
end;
$$;

create or replace function public.set_my_email_copy(p_enabled boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  insert into public.email_settings (user_id, copy_enabled) values (auth.uid(), coalesce(p_enabled, true))
  on conflict (user_id) do update set copy_enabled = excluded.copy_enabled, updated_at = now();
end;
$$;

-- Used by the Edge Function (as the caller) to confirm the caller may trigger sending.
create or replace function public.email_can_send()
returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.has_permission('automation.run', null);
$$;

create or replace function public.email_queue_summary()
returns table (status text, total bigint, newest timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('automation.run', null) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query select o.status::text, count(*), max(o.created_at) from public.email_outbox o group by o.status order by 1;
end;
$$;

revoke execute on function public.set_my_email_copy(boolean), public.email_can_send(), public.email_queue_summary() from public, anon;
grant execute on function public.set_my_email_copy(boolean), public.email_can_send(), public.email_queue_summary() to authenticated;
