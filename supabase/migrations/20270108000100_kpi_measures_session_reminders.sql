-- Phase 35 — proposed designs (NOT approved numbered decisions)
--   PD-15.5 M15 more KPI measures: two further measures (enrolments completed, session places attended) and an optional
--           programme scope, chosen from a FIXED list. No free-form formulas: every figure is counted from recorded data.
--   PD-05.6 M05 session reminders: the session's facilitator or an enrolment manager presses "send reminders" and every
--           booked participant gets an in-app notification. Manual, once per 12 hours per session; not a background job.

-- ------------------------------------------------------------------ PD-15.5
alter table public.kpi_targets drop constraint kpi_targets_metric_code_check;
alter table public.kpi_targets add constraint kpi_targets_metric_code_check
  check (metric_code in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended'));
alter table public.kpi_targets add column programme_id uuid references public.programmes (id) on delete restrict;
create index kpi_targets_programme_idx on public.kpi_targets (programme_id);
drop index public.kpi_targets_uk;
create unique index kpi_targets_uk on public.kpi_targets (organisation_id, metric_code, period_start, period_end, coalesce(programme_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'active';

create or replace function public.set_kpi_target_scoped(p_org uuid, p_metric text, p_target numeric, p_start date, p_end date, p_notes text, p_programme uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null or not private.has_permission('management.kpi.manage', p_org) then
    raise exception 'Not authorised to set targets for this organisation' using errcode = '42501';
  end if;
  if p_metric not in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended') then
    raise exception 'Unknown measure' using errcode = '22023';
  end if;
  if p_target is null or p_target <= 0 or p_start is null or p_end is null or p_end < p_start then
    raise exception 'A target needs a value above zero and a valid period' using errcode = '22023';
  end if;
  if p_programme is not null then
    if p_metric not in ('enrolments_started', 'enrolments_completed', 'certificates_issued', 'sessions_attended') then
      raise exception 'This measure cannot be limited to one programme' using errcode = '22023';
    end if;
    if not exists (select 1 from public.programmes where id = p_programme) then raise exception 'Programme not found' using errcode = 'P0002'; end if;
  end if;
  update public.kpi_targets set status = 'inactive'
   where organisation_id = p_org and metric_code = p_metric and period_start = p_start and period_end = p_end
     and coalesce(programme_id, '00000000-0000-0000-0000-000000000000'::uuid) = coalesce(p_programme, '00000000-0000-0000-0000-000000000000'::uuid)
     and status = 'active';
  insert into public.kpi_targets (organisation_id, metric_code, target_value, period_start, period_end, notes, programme_id, created_by)
  values (p_org, p_metric, p_target, p_start, p_end, nullif(btrim(p_notes), ''), p_programme, auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.kpi_progress()
returns table (target_id uuid, organisation_id uuid, organisation_name text, metric_code text, metric_name text, programme_name text,
               period_start date, period_end date, target_value numeric, actual numeric, percent numeric, notes text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.organisations o where private.has_permission('management.read', o.id)) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  select t.id, t.organisation_id, o.name::text, t.metric_code,
         case t.metric_code when 'enrolments_started' then 'Enrolments approved' when 'certificates_issued' then 'Certificates issued'
              when 'exams_passed' then 'Exam results passed' when 'enrolments_completed' then 'Enrolments completed'
              when 'sessions_attended' then 'Session places attended' else 'People joined' end,
         (select pr.name::text from public.programmes pr where pr.id = t.programme_id),
         t.period_start, t.period_end, t.target_value, a.v, round(a.v * 100.0 / t.target_value, 1), t.notes
    from public.kpi_targets t
    join public.organisations o on o.id = t.organisation_id
    cross join lateral (
      select (case t.metric_code
        when 'enrolments_started' then (select count(*) from public.enrolments e where e.organisation_id = t.organisation_id
             and e.status in ('active', 'completed') and e.requested_at::date between t.period_start and t.period_end
             and (t.programme_id is null or e.programme_id = t.programme_id))
        when 'enrolments_completed' then (select count(*) from public.enrolments e where e.organisation_id = t.organisation_id
             and e.status = 'completed' and e.updated_at::date between t.period_start and t.period_end
             and (t.programme_id is null or e.programme_id = t.programme_id))
        when 'certificates_issued' then (select count(*) from public.certificates c where c.organisation_id = t.organisation_id
             and c.issued_at::date between t.period_start and t.period_end
             and (t.programme_id is null or c.programme_id = t.programme_id))
        when 'sessions_attended' then (select count(*) from public.session_bookings b
             join public.course_sessions s on s.id = b.session_id join public.courses c on c.id = s.course_id
            where b.organisation_id = t.organisation_id and b.attendance = 'present' and s.starts_at::date between t.period_start and t.period_end
              and (t.programme_id is null or c.programme_id = t.programme_id))
        when 'exams_passed' then (select count(*) from public.assessment_results r where r.organisation_id = t.organisation_id
             and r.is_current and r.outcome = 'pass' and r.recorded_at::date between t.period_start and t.period_end)
        else (select count(*) from public.organisation_memberships m where m.organisation_id = t.organisation_id
             and m.created_at::date between t.period_start and t.period_end) end)::numeric as v
    ) a
   where t.status = 'active' and private.has_permission('management.read', t.organisation_id)
   order by t.period_end desc, o.name, t.metric_code;
end;
$$;

-- ------------------------------------------------------------------ PD-05.6
create table public.session_reminders (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.course_sessions (id) on delete restrict,
  sent_by    uuid not null references auth.users (id) on delete restrict,
  sent_at    timestamptz not null default now(),
  recipients integer not null
);
create index session_reminders_session_idx on public.session_reminders (session_id, sent_at);
create index session_reminders_sent_by_idx on public.session_reminders (sent_by);
alter table public.session_reminders enable row level security;
revoke all on public.session_reminders from anon, authenticated;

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
  if exists (select 1 from public.session_reminders r where r.session_id = v_s.id and r.sent_at > now() - interval '12 hours') then
    raise exception 'Reminders for this session were already sent in the last 12 hours' using errcode = '54000';
  end if;
  for v_b in select participant_id from public.session_bookings where session_id = v_s.id and status = 'booked' loop
    perform private.notify(v_b.participant_id, 'session.reminder', 'Reminder: ' || v_title || ' on ' || to_char(v_s.starts_at at time zone 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC', null, '/participant/learning');
    v_n := v_n + 1;
  end loop;
  insert into public.session_reminders (session_id, sent_by, recipients) values (v_s.id, auth.uid(), v_n);
  return v_n;
end;
$$;

revoke execute on function public.set_kpi_target_scoped(uuid, text, numeric, date, date, text, uuid), public.kpi_progress(),
  public.send_session_reminders(uuid) from public, anon;
grant execute on function public.set_kpi_target_scoped(uuid, text, numeric, date, date, text, uuid), public.kpi_progress(),
  public.send_session_reminders(uuid) to authenticated;
