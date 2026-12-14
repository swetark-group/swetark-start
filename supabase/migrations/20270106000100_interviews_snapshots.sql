-- Phase 33 — proposed designs (NOT approved numbered decisions)
--   PD-12.2 M12 interview scheduling: an employer manager schedules an interview for an application that is shortlisted or
--           offered; the applicant is notified, sees it, and can add it to a calendar. Interviews are cancelled, never deleted.
--   PD-15.4 M15 management trends: a person with management access saves a snapshot of the management overview figures they can
--           already see; snapshots are private to the person who took them. This is manual, not a background job, and the trend
--           shown is only as long as the snapshots that person chose to take.

-- ------------------------------------------------------------------ PD-12.2
create table public.interviews (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  location        text check (location is null or char_length(location) <= 200),
  note            text check (note is null or char_length(note) <= 500),
  status          text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  scheduled_by    uuid not null references auth.users (id) on delete restrict,
  created_at      timestamptz not null default now(),
  cancelled_at    timestamptz,
  check (ends_at > starts_at)
);
create index interviews_application_idx on public.interviews (application_id);
create index interviews_org_idx on public.interviews (organisation_id, status);
create index interviews_participant_idx on public.interviews (participant_id);
create index interviews_scheduled_by_idx on public.interviews (scheduled_by);
create trigger interviews_audit after insert or update or delete on public.interviews
  for each row execute function private.audit_row_change();
alter table public.interviews enable row level security;
revoke all on public.interviews from anon, authenticated;
grant select on public.interviews to authenticated;
create policy interviews_select on public.interviews for select to authenticated
  using (participant_id = (select auth.uid()) or private.has_permission('opportunities.manage', organisation_id));

create or replace function public.schedule_interview(p_application_id uuid, p_starts_at timestamptz, p_ends_at timestamptz, p_location text, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_a public.applications; v_title text; v_id uuid;
begin
  select * into v_a from public.applications where id = p_application_id for update;
  if v_a.id is null then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if not private.has_permission('opportunities.manage', v_a.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_a.participant_id = auth.uid() then raise exception 'You cannot schedule an interview for yourself' using errcode = '42501'; end if;
  if v_a.status not in ('shortlisted', 'offered') then raise exception 'Interviews are for shortlisted or offered applications' using errcode = '23514'; end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then raise exception 'The end must be after the start' using errcode = '22023'; end if;
  if p_starts_at <= now() then raise exception 'Choose a time in the future' using errcode = '23514'; end if;
  insert into public.interviews (application_id, organisation_id, participant_id, starts_at, ends_at, location, note, scheduled_by)
  values (v_a.id, v_a.organisation_id, v_a.participant_id, p_starts_at, p_ends_at, nullif(btrim(p_location), ''), nullif(btrim(p_note), ''), auth.uid())
  returning id into v_id;
  select title into v_title from public.opportunities where id = v_a.opportunity_id;
  perform private.notify(v_a.participant_id, 'interview.scheduled', 'Interview scheduled for "' || v_title || '"', null, '/participant/opportunities');
  return v_id;
end;
$$;

create or replace function public.cancel_interview(p_interview_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_i public.interviews;
begin
  select * into v_i from public.interviews where id = p_interview_id for update;
  if v_i.id is null or not private.has_permission('opportunities.manage', v_i.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_i.status <> 'scheduled' then raise exception 'Already cancelled' using errcode = '23514'; end if;
  update public.interviews set status = 'cancelled', cancelled_at = now() where id = p_interview_id;
  perform private.notify(v_i.participant_id, 'interview.cancelled', 'An interview was cancelled', null, '/participant/opportunities');
end;
$$;

-- ------------------------------------------------------------------ PD-15.4
create table public.management_snapshots (
  id        uuid primary key default gen_random_uuid(),
  taken_by  uuid not null references auth.users (id) on delete restrict,
  taken_at  timestamptz not null default now(),
  section   text not null,
  metric    text not null,
  value     numeric not null,
  unit      text
);
create index management_snapshots_taker_idx on public.management_snapshots (taken_by, taken_at);
alter table public.management_snapshots enable row level security;
revoke all on public.management_snapshots from anon, authenticated;
grant select on public.management_snapshots to authenticated;
create policy management_snapshots_select on public.management_snapshots for select to authenticated using (taken_by = (select auth.uid()));

create or replace function public.take_management_snapshot()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.management_snapshots where taken_by = auth.uid() and taken_at > now() - interval '1 minute') > 0 then
    raise exception 'A snapshot was just taken; wait a minute' using errcode = '54000';
  end if;
  insert into public.management_snapshots (taken_by, section, metric, value, unit)
  select auth.uid(), o.section, o.metric, o.value, o.unit from public.management_overview() o;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.schedule_interview(uuid, timestamptz, timestamptz, text, text), public.cancel_interview(uuid),
  public.take_management_snapshot() from public, anon;
grant execute on function public.schedule_interview(uuid, timestamptz, timestamptz, text, text), public.cancel_interview(uuid),
  public.take_management_snapshot() to authenticated;
