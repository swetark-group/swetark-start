-- Phase 29 — proposed designs (the Project Authority's choices in chat on 14 Dec 2026; NOT approved numbered decisions)
--   PD-11.1 M11 adaptive learning: from the participant's OWN exam and mock-test answers, show the chapters they are weakest
--           in (answered at least 5 questions, under 60% correct) and let them practise those chapters. Skill gaps and the
--           programmes that close them already exist (PD-04, PD-05.4); the learning plan puts the two together.
--   PD-15.3 M15 KPI scorecards: a fixed catalogue of measures computed from recorded data; the TARGETS are typed in by an
--           administrator (nothing invented). The scorecard compares actual with target for the period.
-- ------------------------------------------------------------------ M11
create or replace function public.my_weak_chapters()
returns table (chapter_id uuid, programme_id uuid, programme_name text, chapter_title text, answered integer, correct integer, percent numeric, is_weak boolean)
language sql stable security definer set search_path = '' as $$
  with seen as (
    select q.chapter_id, (o.is_correct is true) as ok
      from public.exam_attempts a
      join public.exam_attempt_questions s on s.attempt_id = a.id
      join public.assessment_questions q on q.id = s.question_id
      left join public.exam_answers x on x.attempt_id = a.id and x.question_id = q.id
      left join public.assessment_options o on o.id = x.option_id
     where a.participant_id = auth.uid() and a.status = 'submitted' and q.chapter_id is not null
    union all
    select q.chapter_id, (o.is_correct is true)
      from public.mock_tests m
      join public.mock_test_questions s on s.mock_id = m.id
      join public.assessment_questions q on q.id = s.question_id
      left join public.assessment_options o on o.id = s.option_id
     where m.participant_id = auth.uid() and m.status = 'submitted' and q.chapter_id is not null
  ), agg as (
    select chapter_id, count(*)::integer as answered, count(*) filter (where ok)::integer as correct from seen group by chapter_id
  )
  select c.id, c.programme_id, p.name::text, c.title, a.answered, a.correct,
         round(a.correct * 100.0 / a.answered, 1), (a.answered >= 5 and a.correct * 100.0 / a.answered < 60)
    from agg a join public.exam_chapters c on c.id = a.chapter_id join public.programmes p on p.id = c.programme_id
   where auth.uid() is not null
   order by 8 desc, 7 asc, p.name, c.sequence;
$$;

create or replace function public.exam_chapter_breakdown(p_attempt_id uuid)
returns table (chapter_title text, answered integer, correct integer, percent numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.exam_attempts a where a.id = p_attempt_id and a.status = 'submitted'
                 and (a.participant_id = auth.uid() or private.has_permission('assessment.record', a.organisation_id))) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  return query
  select c.title, count(*)::integer, count(*) filter (where o.is_correct is true)::integer,
         round(count(*) filter (where o.is_correct is true) * 100.0 / count(*), 1)
    from public.exam_attempt_questions s
    join public.assessment_questions q on q.id = s.question_id
    join public.exam_chapters c on c.id = q.chapter_id
    left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
    left join public.assessment_options o on o.id = x.option_id
   where s.attempt_id = p_attempt_id
   group by c.id, c.title, c.sequence
   order by 4 asc, c.sequence;
end;
$$;

-- ------------------------------------------------------------------ M15 KPI
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('management.kpi.manage', 'M15', 'Set KPI targets', 'Set and retire KPI targets for the organisations you manage.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values ('super_admin','management.kpi.manage'), ('group_admin','management.kpi.manage')) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create table public.kpi_targets (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  metric_code     text not null check (metric_code in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined')),
  target_value    numeric(12, 2) not null check (target_value > 0),
  period_start    date not null,
  period_end      date not null,
  notes           text check (notes is null or char_length(notes) <= 500),
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  check (period_end >= period_start)
);
create unique index kpi_targets_uk on public.kpi_targets (organisation_id, metric_code, period_start, period_end) where status = 'active';
create index kpi_targets_org_idx on public.kpi_targets (organisation_id);
create index kpi_targets_created_by_idx on public.kpi_targets (created_by);
alter table public.kpi_targets enable row level security;
revoke all on public.kpi_targets from anon, authenticated;
grant select on public.kpi_targets to authenticated;
create policy kpi_targets_select on public.kpi_targets for select to authenticated
  using (private.has_permission('management.read', organisation_id));
create trigger kpi_targets_audit after insert or update or delete on public.kpi_targets
  for each row execute function private.audit_row_change();

create or replace function public.set_kpi_target(p_org uuid, p_metric text, p_target numeric, p_start date, p_end date, p_notes text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null or not private.has_permission('management.kpi.manage', p_org) then
    raise exception 'Not authorised to set targets for this organisation' using errcode = '42501';
  end if;
  if p_metric not in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined') then
    raise exception 'Unknown measure' using errcode = '22023';
  end if;
  if p_target is null or p_target <= 0 or p_start is null or p_end is null or p_end < p_start then
    raise exception 'A target needs a value above zero and a valid period' using errcode = '22023';
  end if;
  update public.kpi_targets set status = 'inactive'
   where organisation_id = p_org and metric_code = p_metric and period_start = p_start and period_end = p_end and status = 'active';
  insert into public.kpi_targets (organisation_id, metric_code, target_value, period_start, period_end, notes, created_by)
  values (p_org, p_metric, p_target, p_start, p_end, nullif(btrim(p_notes), ''), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_kpi_target(p_target_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.kpi_targets where id = p_target_id;
  if v_org is null or not private.has_permission('management.kpi.manage', v_org) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  update public.kpi_targets set status = 'inactive' where id = p_target_id;
end;
$$;

create or replace function public.kpi_scorecard()
returns table (target_id uuid, organisation_id uuid, organisation_name text, metric_code text, metric_name text,
               period_start date, period_end date, target_value numeric, actual numeric, percent numeric, notes text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.organisations o where private.has_permission('management.read', o.id)) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  select t.id, t.organisation_id, o.name::text, t.metric_code,
         case t.metric_code when 'enrolments_started' then 'Enrolments approved' when 'certificates_issued' then 'Certificates issued'
              when 'exams_passed' then 'Exam results passed' else 'People joined' end,
         t.period_start, t.period_end, t.target_value, a.v, round(a.v * 100.0 / t.target_value, 1), t.notes
    from public.kpi_targets t
    join public.organisations o on o.id = t.organisation_id
    cross join lateral (
      select (case t.metric_code
        when 'enrolments_started' then (select count(*) from public.enrolments e where e.organisation_id = t.organisation_id
             and e.status in ('active', 'completed') and e.requested_at::date between t.period_start and t.period_end)
        when 'certificates_issued' then (select count(*) from public.certificates c where c.organisation_id = t.organisation_id
             and c.issued_at::date between t.period_start and t.period_end)
        when 'exams_passed' then (select count(*) from public.assessment_results r where r.organisation_id = t.organisation_id
             and r.is_current and r.outcome = 'pass' and r.recorded_at::date between t.period_start and t.period_end)
        else (select count(*) from public.organisation_memberships m where m.organisation_id = t.organisation_id
             and m.created_at::date between t.period_start and t.period_end) end)::numeric as v
    ) a
   where t.status = 'active' and private.has_permission('management.read', t.organisation_id)
   order by t.period_end desc, o.name, t.metric_code;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.my_weak_chapters()', 'public.exam_chapter_breakdown(uuid)', 'public.set_kpi_target(uuid, text, numeric, date, date, text)',
    'public.retire_kpi_target(uuid)', 'public.kpi_scorecard()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
