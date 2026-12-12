-- =============================================================================
-- Migration 0026 — M05 session booking and attendance
-- Proposed design PD-05.4 (NOT an approved numbered decision).
--   A participant with an ACTIVE enrolment in the course's programme may book a scheduled, future session while
--   seats remain, and cancel before it starts. Attendance is marked after the start by the session's facilitator
--   or by an enrolment manager of the participant's organisation. Bookings are cancelled, never deleted.
-- =============================================================================
create type public.booking_status as enum ('booked', 'cancelled');
create type public.attendance_status as enum ('present', 'absent');

create table public.session_bookings (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references public.course_sessions (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  enrolment_id    uuid not null references public.enrolments (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.booking_status not null default 'booked',
  attendance      public.attendance_status,
  marked_by       uuid references auth.users (id) on delete restrict,
  marked_at       timestamptz,
  created_at      timestamptz not null default now(),
  cancelled_at    timestamptz
);
create unique index session_bookings_open_uk on public.session_bookings (session_id, participant_id) where status = 'booked';
create index session_bookings_session_idx on public.session_bookings (session_id);
create index session_bookings_participant_idx on public.session_bookings (participant_id);
create index session_bookings_enrolment_idx on public.session_bookings (enrolment_id);
create index session_bookings_org_idx on public.session_bookings (organisation_id);
create index session_bookings_marked_by_idx on public.session_bookings (marked_by);

create trigger session_bookings_audit after insert or update or delete on public.session_bookings
  for each row execute function private.audit_row_change();

alter table public.session_bookings enable row level security;
revoke all on public.session_bookings from anon, authenticated;
grant select on public.session_bookings to authenticated;
create policy session_bookings_select on public.session_bookings for select to authenticated
  using (
    participant_id = (select auth.uid())
    or private.has_permission('learning.enrolments.manage', organisation_id)
    or exists (select 1 from public.course_sessions s where s.id = session_id and s.facilitator_id = (select auth.uid()))
  );

create or replace function public.book_session(p_session_id uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_s public.course_sessions; v_e public.enrolments; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_s from public.course_sessions where id = p_session_id for update;
  if v_s.id is null then raise exception 'Session not found' using errcode = 'P0002'; end if;
  if v_s.status <> 'scheduled' then raise exception 'This session was cancelled' using errcode = '23514'; end if;
  if v_s.starts_at <= now() then raise exception 'This session has already started' using errcode = '23514'; end if;
  select e.* into v_e from public.enrolments e
   join public.courses c on c.programme_id = e.programme_id
   where c.id = v_s.course_id and e.participant_id = auth.uid() and e.status = 'active' limit 1;
  if v_e.id is null then raise exception 'You need an active enrolment in this programme' using errcode = '42501'; end if;
  if exists (select 1 from public.session_bookings b where b.session_id = v_s.id and b.participant_id = auth.uid() and b.status = 'booked') then
    raise exception 'You have already booked this session' using errcode = '23505';
  end if;
  if v_s.capacity is not null and
     (select count(*) from public.session_bookings b where b.session_id = v_s.id and b.status = 'booked') >= v_s.capacity then
    raise exception 'This session is full' using errcode = '54000';
  end if;
  insert into public.session_bookings (session_id, participant_id, enrolment_id, organisation_id)
  values (v_s.id, auth.uid(), v_e.id, v_e.organisation_id) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_b public.session_bookings; v_start timestamptz;
begin
  select * into v_b from public.session_bookings where id = p_booking_id and participant_id = auth.uid() for update;
  if v_b.id is null then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  select starts_at into v_start from public.course_sessions where id = v_b.session_id;
  if v_b.status <> 'booked' then raise exception 'Already cancelled' using errcode = '23514'; end if;
  if v_start <= now() then raise exception 'The session has started; ask your administrator' using errcode = '23514'; end if;
  update public.session_bookings set status = 'cancelled', cancelled_at = now() where id = v_b.id;
end;
$$;

create or replace function public.mark_attendance(p_booking_id uuid, p_present boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_b public.session_bookings; v_s public.course_sessions;
begin
  select * into v_b from public.session_bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  select * into v_s from public.course_sessions where id = v_b.session_id;
  if not (private.has_permission('learning.enrolments.manage', v_b.organisation_id) or v_s.facilitator_id = auth.uid()) then
    raise exception 'Not authorised to mark attendance' using errcode = '42501';
  end if;
  if v_b.participant_id = auth.uid() then raise exception 'You cannot mark your own attendance' using errcode = '42501'; end if;
  if v_b.status <> 'booked' then raise exception 'This booking was cancelled' using errcode = '23514'; end if;
  if v_s.starts_at > now() then raise exception 'The session has not started yet' using errcode = '23514'; end if;
  if p_present is null then raise exception 'Choose present or absent' using errcode = '22023'; end if;
  update public.session_bookings
     set attendance = case when p_present then 'present'::public.attendance_status else 'absent'::public.attendance_status end,
         marked_by = auth.uid(), marked_at = now()
   where id = v_b.id;
end;
$$;

-- Seats taken per session, visible to any signed-in person (counts only, no names).
create or replace function public.session_seats()
returns table (session_id uuid, booked bigint)
language sql stable security definer set search_path = '' as $$
  select b.session_id, count(*) from public.session_bookings b
  where b.status = 'booked' and auth.uid() is not null group by b.session_id;
$$;

revoke execute on function public.book_session(uuid), public.cancel_booking(uuid), public.mark_attendance(uuid, boolean),
  public.session_seats() from public, anon;
grant execute on function public.book_session(uuid), public.cancel_booking(uuid), public.mark_attendance(uuid, boolean),
  public.session_seats() to authenticated;
