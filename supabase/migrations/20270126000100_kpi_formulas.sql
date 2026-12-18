-- Phase 71: free-form KPI formulas (PD-15.7, proposed design: the Project Authority's request in chat).
-- A formula measure combines the existing counted measures with one operation, for example
--   "Exam results passed ÷ Enrolments started × 100".
--   * Built from a FIXED list of counted measures, one operator (add, subtract, multiply, divide) and either a second measure
--     or a number. Nothing typed by the user is ever run as code.
--   * Every figure is counted from recorded data for the chosen period. A division by zero gives no result, not a made-up one.
--   * A formula is not edited: remove it and create a new one (the audit trail keeps both).

create table public.kpi_formulas (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 3 and 80),
  left_metric     text not null check (left_metric in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended')),
  operator        text not null check (operator in ('add', 'subtract', 'multiply', 'divide')),
  right_metric    text check (right_metric is null or right_metric in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended')),
  right_constant  numeric(12, 4),
  as_percent      boolean not null default false,
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  check ((right_metric is null) <> (right_constant is null))
);
create unique index kpi_formulas_name_uk on public.kpi_formulas (organisation_id, lower(btrim(name))) where status = 'active';
create index kpi_formulas_org_idx on public.kpi_formulas (organisation_id);
create index kpi_formulas_created_by_idx on public.kpi_formulas (created_by);
alter table public.kpi_formulas enable row level security;
revoke all on public.kpi_formulas from anon, authenticated;
grant select on public.kpi_formulas to authenticated;
create policy kpi_formulas_select on public.kpi_formulas for select to authenticated
  using (private.has_permission('management.read', organisation_id));
create trigger kpi_formulas_audit after insert or update or delete on public.kpi_formulas
  for each row execute function private.audit_row_change();

create or replace function private.kpi_metric_label(p_metric text)
returns text language sql immutable set search_path = '' as $$
  select case when p_metric is null then null when p_metric = 'enrolments_started' then 'Enrolments started' when p_metric = 'certificates_issued' then 'Certificates issued'
              when p_metric = 'exams_passed' then 'Exam results passed' when p_metric = 'enrolments_completed' then 'Enrolments completed'
              when p_metric = 'sessions_attended' then 'Session places attended' else 'People joined' end;
$$;

-- The same counts as public.kpi_progress, for one organisation and period, across all programmes.
create or replace function private.kpi_measure_value(p_org uuid, p_metric text, p_start date, p_end date)
returns numeric
language sql stable security definer set search_path = '' as $$
  select (case p_metric
    when 'enrolments_started' then (select count(*) from public.enrolments e where e.organisation_id = p_org
         and e.status in ('active', 'completed') and e.requested_at::date between p_start and p_end)
    when 'enrolments_completed' then (select count(*) from public.enrolments e where e.organisation_id = p_org
         and e.status = 'completed' and e.updated_at::date between p_start and p_end)
    when 'certificates_issued' then (select count(*) from public.certificates c where c.organisation_id = p_org
         and c.issued_at::date between p_start and p_end)
    when 'sessions_attended' then (select count(*) from public.session_bookings b
         join public.course_sessions s on s.id = b.session_id
        where b.organisation_id = p_org and b.attendance = 'present' and s.starts_at::date between p_start and p_end)
    when 'exams_passed' then (select count(*) from public.assessment_results r where r.organisation_id = p_org
         and r.is_current and r.outcome = 'pass' and r.recorded_at::date between p_start and p_end)
    else (select count(*) from public.organisation_memberships m where m.organisation_id = p_org
         and m.created_at::date between p_start and p_end) end)::numeric;
$$;

create or replace function public.save_kpi_formula(p_org uuid, p_name text, p_left_metric text, p_operator text,
                                                   p_right_metric text, p_right_constant numeric, p_as_percent boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null or not coalesce(private.has_permission('management.kpi.manage', p_org), false) then
    raise exception 'Not authorised to define formulas for this organisation' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 3 and 80 then
    raise exception 'A formula needs a name of 3 to 80 characters' using errcode = '22023';
  end if;
  if p_left_metric is null or p_left_metric not in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended') then
    raise exception 'Unknown measure' using errcode = '22023';
  end if;
  if p_operator is null or p_operator not in ('add', 'subtract', 'multiply', 'divide') then
    raise exception 'Unknown operation' using errcode = '22023';
  end if;
  if (p_right_metric is null) = (p_right_constant is null) then
    raise exception 'Give either a second measure or a number, not both and not neither' using errcode = '22023';
  end if;
  if p_right_metric is not null and p_right_metric not in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended') then
    raise exception 'Unknown measure' using errcode = '22023';
  end if;
  if p_right_constant is not null and abs(p_right_constant) > 100000000 then
    raise exception 'The number is too large' using errcode = '22023';
  end if;
  if exists (select 1 from public.kpi_formulas where organisation_id = p_org and status = 'active' and lower(btrim(name)) = lower(btrim(p_name))) then
    raise exception 'A formula with this name already exists' using errcode = '23505';
  end if;
  insert into public.kpi_formulas (organisation_id, name, left_metric, operator, right_metric, right_constant, as_percent, created_by)
  values (p_org, btrim(p_name), p_left_metric, p_operator, p_right_metric, p_right_constant, coalesce(p_as_percent, false), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_kpi_formula(p_formula_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.kpi_formulas where id = p_formula_id;
  if v_org is null or not coalesce(private.has_permission('management.kpi.manage', v_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  update public.kpi_formulas set status = 'inactive' where id = p_formula_id;
end;
$$;

create or replace function public.kpi_formula_values(p_start date, p_end date)
returns table (formula_id uuid, organisation_id uuid, organisation_name text, name text, expression text,
               left_value numeric, right_value numeric, result numeric, as_percent boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_end < p_start or p_end - p_start > 3660 then
    raise exception 'Choose a valid period of up to ten years' using errcode = '22023';
  end if;
  if not exists (select 1 from public.organisations o where private.has_permission('management.read', o.id)) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  select f.id, f.organisation_id, o.name::text, f.name,
         private.kpi_metric_label(f.left_metric)
           || case f.operator when 'add' then ' + ' when 'subtract' then ' − ' when 'multiply' then ' × ' else ' ÷ ' end
           || coalesce(private.kpi_metric_label(f.right_metric), trim(trailing '.' from trim(trailing '0' from f.right_constant::text)))
           || case when f.as_percent then ' × 100' else '' end,
         v.l, v.r,
         case when v.l is null or v.r is null then null
              when f.operator = 'divide' and v.r = 0 then null
              else round((case f.operator when 'add' then v.l + v.r when 'subtract' then v.l - v.r when 'multiply' then v.l * v.r else v.l / v.r end)
                         * case when f.as_percent then 100 else 1 end, 2) end,
         f.as_percent
    from public.kpi_formulas f
    join public.organisations o on o.id = f.organisation_id
    cross join lateral (
      select private.kpi_measure_value(f.organisation_id, f.left_metric, p_start, p_end) as l,
             case when f.right_metric is null then f.right_constant
                  else private.kpi_measure_value(f.organisation_id, f.right_metric, p_start, p_end) end as r
    ) v
   where f.status = 'active' and private.has_permission('management.read', f.organisation_id)
   order by o.name, f.name;
end;
$$;

revoke execute on function public.save_kpi_formula(uuid, text, text, text, text, numeric, boolean), public.retire_kpi_formula(uuid),
  public.kpi_formula_values(date, date) from public, anon;
grant execute on function public.save_kpi_formula(uuid, text, text, text, text, numeric, boolean), public.retire_kpi_formula(uuid),
  public.kpi_formula_values(date, date) to authenticated;
