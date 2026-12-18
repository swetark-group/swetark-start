-- Phase 76 — proposed design PD-05.8 (automatic session reminders, a background job).
-- Requested by the Project Authority on 18 Dec 2026: "build session reminders as background jobs".
--   * The daily job (switch "session_reminders", starts OFF) runs at 02:00 India time. For every scheduled session that starts
--     TOMORROW (India calendar day) it sends each person with a booked place an in-app reminder, once per session.
--   * It uses the same reminder text as the manual "send reminders" button. Nothing is sent by e-mail or SMS.
--   * Manual reminders are unchanged and independent: a manual send never stops the automatic one, and the automatic one never
--     blocks a manual send. The automatic reminder is recorded in `session_reminders` with source 'automatic' and no sender.
--   * A session that is created or booked after the daily run for its day gets no automatic reminder (use the manual button).
--   * A day missed while the job is off is not made up later.

alter table public.background_jobs drop constraint background_jobs_job_key_check;
alter table public.background_jobs add constraint background_jobs_job_key_check
  check (job_key in ('student_id_card_cleanup', 'student_status_expiry_notice', 'scheduled_exports', 'session_reminders'));
insert into public.background_jobs (job_key, description) values
  ('session_reminders', 'The day before a scheduled session (India time), remind everyone with a booked place, once per session.');

alter table public.session_reminders alter column sent_by drop not null;
alter table public.session_reminders add column source text not null default 'manual' check (source in ('manual', 'automatic'));
create unique index session_reminders_automatic_once_idx on public.session_reminders (session_id) where source = 'automatic';

-- the manual button: same checks and text as before; only manual sends count towards its 12-hour limit
create or replace function public.send_session_reminders(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_s public.course_sessions; v_title text; v_n integer := 0; v_b record; v_allowed boolean;
begin
  select * into v_s from public.course_sessions where id = p_session_id for update;
  if v_s.id is null then raise exception 'Session not found' using errcode = 'P0002'; end if;
  select title into v_title from public.courses where id = v_s.course_id;
  v_allowed := coalesce(v_s.facilitator_id = auth.uid(), false) or exists (
    select 1 from public.session_bookings b where b.session_id = v_s.id and private.has_permission('learning.enrolments.manage', b.organisation_id));
  if not v_allowed and not private.has_permission('learning.enrolments.manage', null) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_s.status <> 'scheduled' or v_s.starts_at <= now() then raise exception 'Reminders are for upcoming scheduled sessions' using errcode = '23514'; end if;
  if exists (select 1 from public.session_reminders r where r.session_id = v_s.id and r.source = 'manual' and r.sent_at > now() - interval '12 hours') then
    raise exception 'Reminders for this session were already sent in the last 12 hours' using errcode = '54000';
  end if;
  for v_b in select participant_id from public.session_bookings where session_id = v_s.id and status = 'booked' loop
    perform private.notify(v_b.participant_id, 'session.reminder', 'Reminder: ' || v_title || ' on ' || to_char(v_s.starts_at at time zone 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC', null, '/participant/learning');
    v_n := v_n + 1;
  end loop;
  insert into public.session_reminders (session_id, sent_by, source, recipients) values (v_s.id, auth.uid(), 'manual', v_n);
  return v_n;
end;
$$;
revoke execute on function public.send_session_reminders(uuid) from public, anon;
grant execute on function public.send_session_reminders(uuid) to authenticated;

-- sessions that start tomorrow (India date) and have had no automatic reminder yet: shown before the job is switched on
create or replace function public.session_reminders_due_count()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('automation.run', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return (select count(*)::integer from public.course_sessions s
           where s.status = 'scheduled' and s.starts_at > now()
             and (s.starts_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date + 1
             and not exists (select 1 from public.session_reminders r where r.session_id = s.id and r.source = 'automatic'));
end;
$$;

-- the daily job (service role only)
create or replace function public.session_reminders_run_due()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_tomorrow date := (now() at time zone 'Asia/Kolkata')::date + 1;
  v_s record; v_b record; v_sessions integer := 0; v_people integer := 0; v_n integer;
begin
  for v_s in
    select s.id, s.starts_at, c.title
      from public.course_sessions s join public.courses c on c.id = s.course_id
     where s.status = 'scheduled' and s.starts_at > now()
       and (s.starts_at at time zone 'Asia/Kolkata')::date = v_tomorrow
       and not exists (select 1 from public.session_reminders r where r.session_id = s.id and r.source = 'automatic')
     order by s.starts_at
     for update of s skip locked
  loop
    v_n := 0;
    for v_b in select participant_id from public.session_bookings where session_id = v_s.id and status = 'booked' loop
      perform private.notify(v_b.participant_id, 'session.reminder',
        'Reminder: ' || v_s.title || ' on ' || to_char(v_s.starts_at at time zone 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC', null, '/participant/learning');
      v_n := v_n + 1;
    end loop;
    insert into public.session_reminders (session_id, sent_by, source, recipients) values (v_s.id, null, 'automatic', v_n);
    v_sessions := v_sessions + 1;
    v_people := v_people + v_n;
  end loop;
  return jsonb_build_object('sessions', v_sessions, 'people', v_people);
end;
$$;

revoke execute on function public.session_reminders_due_count() from public, anon;
grant execute on function public.session_reminders_due_count() to authenticated;
revoke execute on function public.session_reminders_run_due() from public, anon, authenticated;
grant execute on function public.session_reminders_run_due() to service_role;
