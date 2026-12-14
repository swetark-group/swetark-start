-- Phase 32 — proposed designs (NOT approved numbered decisions)
--   PD-05.5 M05 waiting list: when a session is full a participant can join its waiting list; when a booking is cancelled the
--           person who has waited longest (and still has an active enrolment) is booked automatically and notified.
--   PD-11.2 M11 trainer-assigned remedial plans: an enrolment manager assigns a participant a chapter to practise, with a note and
--           an optional due date. The participant sees it on their learning plan and marks it done. No AI, no scoring.
--   PD-12.1 M12 saved opportunity searches: a participant saves keyword/working-mode/employment-type filters under a name.

-- ------------------------------------------------------------------ PD-05.5 waiting list
create table public.session_waitlist (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references public.course_sessions (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  enrolment_id    uuid not null references public.enrolments (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          text not null default 'waiting' check (status in ('waiting', 'promoted', 'left')),
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);
create unique index session_waitlist_open_uk on public.session_waitlist (session_id, participant_id) where status = 'waiting';
create index session_waitlist_session_idx on public.session_waitlist (session_id, status, created_at);
create index session_waitlist_participant_idx on public.session_waitlist (participant_id);
create index session_waitlist_enrolment_idx on public.session_waitlist (enrolment_id);
create index session_waitlist_org_idx on public.session_waitlist (organisation_id);
create trigger session_waitlist_audit after insert or update or delete on public.session_waitlist
  for each row execute function private.audit_row_change();
alter table public.session_waitlist enable row level security;
revoke all on public.session_waitlist from anon, authenticated;
grant select on public.session_waitlist to authenticated;
create policy session_waitlist_select on public.session_waitlist for select to authenticated
  using (participant_id = (select auth.uid()) or private.has_permission('learning.enrolments.manage', organisation_id));

create or replace function public.join_waitlist(p_session_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_s public.course_sessions; v_e public.enrolments; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_s from public.course_sessions where id = p_session_id for update;
  if v_s.id is null then raise exception 'Session not found' using errcode = 'P0002'; end if;
  if v_s.status <> 'scheduled' or v_s.starts_at <= now() then raise exception 'This session is not open for booking' using errcode = '23514'; end if;
  select e.* into v_e from public.enrolments e join public.courses c on c.programme_id = e.programme_id
   where c.id = v_s.course_id and e.participant_id = auth.uid() and e.status = 'active' limit 1;
  if v_e.id is null then raise exception 'You need an active enrolment in this programme' using errcode = '42501'; end if;
  if v_s.capacity is null or (select count(*) from public.session_bookings b where b.session_id = v_s.id and b.status = 'booked') < v_s.capacity then
    raise exception 'There are seats left; book the session instead' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_bookings b where b.session_id = v_s.id and b.participant_id = auth.uid() and b.status = 'booked') then
    raise exception 'You have already booked this session' using errcode = '23505';
  end if;
  insert into public.session_waitlist (session_id, participant_id, enrolment_id, organisation_id)
  values (v_s.id, auth.uid(), v_e.id, v_e.organisation_id) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.leave_waitlist(p_entry_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.session_waitlist set status = 'left', resolved_at = now()
   where id = p_entry_id and participant_id = auth.uid() and status = 'waiting';
  if not found then raise exception 'Waiting-list entry not found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.cancel_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_b public.session_bookings; v_s public.course_sessions; v_w public.session_waitlist;
begin
  select * into v_b from public.session_bookings where id = p_booking_id and participant_id = auth.uid() for update;
  if v_b.id is null then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  select * into v_s from public.course_sessions where id = v_b.session_id for update;
  if v_b.status <> 'booked' then raise exception 'Already cancelled' using errcode = '23514'; end if;
  if v_s.starts_at <= now() then raise exception 'The session has started; ask your administrator' using errcode = '23514'; end if;
  update public.session_bookings set status = 'cancelled', cancelled_at = now() where id = v_b.id;
  -- promote the longest-waiting person who still has an active enrolment
  for v_w in select w.* from public.session_waitlist w
              join public.enrolments e on e.id = w.enrolment_id and e.status = 'active'
             where w.session_id = v_s.id and w.status = 'waiting' order by w.created_at loop
    insert into public.session_bookings (session_id, participant_id, enrolment_id, organisation_id)
    values (v_s.id, v_w.participant_id, v_w.enrolment_id, v_w.organisation_id);
    update public.session_waitlist set status = 'promoted', resolved_at = now() where id = v_w.id;
    perform private.notify(v_w.participant_id, 'session.promoted', 'A seat opened: you are booked on the session', null, '/participant/learning');
    exit;
  end loop;
end;
$$;

-- ------------------------------------------------------------------ PD-11.2 remedial plans
create table public.remedial_plans (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  chapter_id      uuid not null references public.exam_chapters (id) on delete restrict,
  note            text check (note is null or char_length(note) <= 1000),
  due_on          date,
  status          text not null default 'assigned' check (status in ('assigned', 'done', 'withdrawn')),
  assigned_by     uuid not null references auth.users (id) on delete restrict,
  assigned_at     timestamptz not null default now(),
  closed_at       timestamptz
);
create index remedial_plans_participant_idx on public.remedial_plans (participant_id, status);
create index remedial_plans_org_idx on public.remedial_plans (organisation_id, status);
create index remedial_plans_chapter_idx on public.remedial_plans (chapter_id);
create index remedial_plans_assigned_by_idx on public.remedial_plans (assigned_by);
create trigger remedial_plans_audit after insert or update or delete on public.remedial_plans
  for each row execute function private.audit_row_change();
alter table public.remedial_plans enable row level security;
revoke all on public.remedial_plans from anon, authenticated;
grant select on public.remedial_plans to authenticated;
create policy remedial_plans_select on public.remedial_plans for select to authenticated
  using (participant_id = (select auth.uid()) or private.has_permission('learning.enrolments.manage', organisation_id));

create or replace function public.assign_remedial_plan(p_org uuid, p_participant uuid, p_chapter uuid, p_note text, p_due_on date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_title text;
begin
  if not private.has_permission('learning.enrolments.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_participant = auth.uid() then raise exception 'You cannot assign a plan to yourself' using errcode = '42501'; end if;
  if not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant and m.organisation_id = p_org and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  select title into v_title from public.exam_chapters where id = p_chapter and status = 'active';
  if v_title is null then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
  if p_due_on is not null and p_due_on < current_date then raise exception 'The due date is in the past' using errcode = '23514'; end if;
  insert into public.remedial_plans (organisation_id, participant_id, chapter_id, note, due_on, assigned_by)
  values (p_org, p_participant, p_chapter, nullif(btrim(p_note), ''), p_due_on, auth.uid()) returning id into v_id;
  perform private.notify(p_participant, 'learning.remedial', 'Practice assigned: ' || v_title, null, '/participant/learning-plan');
  return v_id;
end;
$$;

create or replace function public.complete_remedial_plan(p_plan_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.remedial_plans set status = 'done', closed_at = now() where id = p_plan_id and participant_id = auth.uid() and status = 'assigned';
  if not found then raise exception 'Plan not found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.withdraw_remedial_plan(p_plan_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.remedial_plans;
begin
  select * into v_p from public.remedial_plans where id = p_plan_id for update;
  if v_p.id is null or not private.has_permission('learning.enrolments.manage', v_p.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_p.status <> 'assigned' then raise exception 'Only an open plan can be withdrawn' using errcode = '23514'; end if;
  update public.remedial_plans set status = 'withdrawn', closed_at = now() where id = p_plan_id;
end;
$$;

-- ------------------------------------------------------------------ PD-12.1 saved searches
create table public.saved_searches (
  id              uuid primary key default gen_random_uuid(),
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 1 and 80),
  keyword         text check (keyword is null or char_length(keyword) <= 100),
  working_mode    text check (working_mode is null or working_mode in ('on_site', 'hybrid', 'remote')),
  employment_type text check (employment_type is null or employment_type in ('full_time', 'part_time', 'contract', 'freelance', 'internship')),
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now()
);
create index saved_searches_participant_idx on public.saved_searches (participant_id, status);
create trigger saved_searches_audit after insert or update or delete on public.saved_searches
  for each row execute function private.audit_row_change();
alter table public.saved_searches enable row level security;
revoke all on public.saved_searches from anon, authenticated;
grant select on public.saved_searches to authenticated;
create policy saved_searches_select on public.saved_searches for select to authenticated using (participant_id = (select auth.uid()));

create or replace function public.save_search(p_name text, p_keyword text, p_working_mode text, p_employment_type text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Sign in first' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) = 0 then raise exception 'Give the search a name' using errcode = '22023'; end if;
  if (select count(*) from public.saved_searches where participant_id = auth.uid() and status = 'active') >= 20 then
    raise exception 'You can keep up to 20 saved searches' using errcode = '54000';
  end if;
  insert into public.saved_searches (participant_id, name, keyword, working_mode, employment_type)
  values (auth.uid(), btrim(p_name), nullif(btrim(p_keyword), ''), nullif(p_working_mode, ''), nullif(p_employment_type, '')) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.delete_saved_search(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.saved_searches set status = 'inactive' where id = p_id and participant_id = auth.uid() and status = 'active';
  if not found then raise exception 'Saved search not found' using errcode = 'P0002'; end if;
end;
$$;

revoke execute on function public.join_waitlist(uuid), public.leave_waitlist(uuid), public.cancel_booking(uuid),
  public.assign_remedial_plan(uuid, uuid, uuid, text, date), public.complete_remedial_plan(uuid), public.withdraw_remedial_plan(uuid),
  public.save_search(text, text, text, text), public.delete_saved_search(uuid) from public, anon;
grant execute on function public.join_waitlist(uuid), public.leave_waitlist(uuid), public.cancel_booking(uuid),
  public.assign_remedial_plan(uuid, uuid, uuid, text, date), public.complete_remedial_plan(uuid), public.withdraw_remedial_plan(uuid),
  public.save_search(text, text, text, text), public.delete_saved_search(uuid) to authenticated;
