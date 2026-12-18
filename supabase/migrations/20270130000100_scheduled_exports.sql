-- Phase 75 — proposed design PD-16.2 (scheduled exports, saved inside the app).
-- Requested by the Project Authority on 18 Dec 2026: "yes" to scheduled exports with the files saved inside the app, starting with
-- the management overview, the KPI scorecard and the geography report. E-mail delivery is NOT built (needs the Resend setup).
--   * A person with management access saves a schedule: one of the three reports, weekly (a weekday) or monthly (day 1 to 28).
--   * The daily background job (switch "scheduled_exports", starts OFF) makes the saved copy on the day, in India time.
--   * A saved copy holds the exact figures the report showed that person at that moment (the same functions, run as them).
--     It is downloaded as CSV or PDF in the browser, like the manual downloads. Nothing is recalculated on download.
--   * Only the owner can see their schedules and copies. A copy is never changed or removed (no deletes).
--   * If the owner has lost management access by the day, no copy is made and the failure is shown on the schedule.

alter table public.background_jobs drop constraint background_jobs_job_key_check;
alter table public.background_jobs add constraint background_jobs_job_key_check
  check (job_key in ('student_id_card_cleanup', 'student_status_expiry_notice', 'scheduled_exports'));
insert into public.background_jobs (job_key, description) values
  ('scheduled_exports', 'Save the management overview, KPI scorecard and geography report on the days people have scheduled.');

create table public.scheduled_exports (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users (id) on delete restrict,
  report       text not null check (report in ('management_overview', 'kpi_scorecard', 'geography_report')),
  frequency    text not null check (frequency in ('weekly', 'monthly')),
  run_day      smallint not null,
  status       text not null default 'active' check (status in ('active', 'stopped')),
  last_run_on  date,
  last_status  text check (last_status is null or last_status in ('ok', 'error')),
  last_message text check (last_message is null or char_length(last_message) <= 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check ((frequency = 'weekly' and run_day between 1 and 7) or (frequency = 'monthly' and run_day between 1 and 28))
);
create index scheduled_exports_owner_idx on public.scheduled_exports (owner_id, status);

create table public.scheduled_export_files (
  id           uuid primary key default gen_random_uuid(),
  export_id    uuid not null references public.scheduled_exports (id) on delete restrict,
  owner_id     uuid not null references auth.users (id) on delete restrict,
  report       text not null,
  title        text not null,
  trigger      text not null check (trigger in ('schedule', 'manual')),
  made_at      timestamptz not null default now(),
  columns      jsonb not null,
  rows         jsonb not null,
  row_count    integer not null check (row_count >= 0)
);
create index scheduled_export_files_export_idx on public.scheduled_export_files (export_id, made_at desc);
create index scheduled_export_files_owner_idx on public.scheduled_export_files (owner_id, made_at desc);

create trigger scheduled_exports_audit after insert or update or delete on public.scheduled_exports for each row execute function private.audit_row_change();

alter table public.scheduled_exports enable row level security;
alter table public.scheduled_export_files enable row level security;
revoke all on public.scheduled_exports, public.scheduled_export_files from anon, authenticated;
grant select on public.scheduled_exports, public.scheduled_export_files to authenticated;
create policy scheduled_exports_select on public.scheduled_exports for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce(private.has_permission('management.read', null), false));
create policy scheduled_export_files_select on public.scheduled_export_files for select to authenticated
  using (owner_id = (select auth.uid()) and coalesce(private.has_permission('management.read', null), false));

-- The figures of one report, as the CURRENT user (auth.uid()) sees them: the same functions the report pages call.
create or replace function private.export_snapshot(p_report text)
returns table (title text, columns jsonb, rows jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  if p_report = 'management_overview' then
    return query select 'Management overview'::text, '["Section","Measure","Value","Unit"]'::jsonb,
      coalesce(jsonb_agg(jsonb_build_array(t.section, t.metric, t.value, t.unit)), '[]'::jsonb) from public.management_overview() t;
  elsif p_report = 'kpi_scorecard' then
    return query select 'KPI scorecard'::text, '["Organisation","Measure","Programme","From","To","Target","Actual","Achieved %"]'::jsonb,
      coalesce(jsonb_agg(jsonb_build_array(t.organisation_name, t.metric_name, coalesce(t.programme_name, 'All programmes'),
        t.period_start, t.period_end, t.target_value, t.actual, t.percent)), '[]'::jsonb) from public.kpi_progress() t;
  elsif p_report = 'geography_report' then
    return query select 'Geography'::text, '["Country","Region","Participants","Skills","Certificates"]'::jsonb,
      coalesce(jsonb_agg(case when t.hidden
        then jsonb_build_array(case when t.country_code = '--' then 'Not stated' else t.country_code end, t.region, 'fewer than 3', '', '')
        else jsonb_build_array(case when t.country_code = '--' then 'Not stated' else t.country_code end, t.region, t.participants, t.skills, t.certificates) end), '[]'::jsonb)
      from public.geography_report() t;
  else
    raise exception 'Unknown report' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function private.export_snapshot(text) from public, anon, authenticated;

-- make one saved copy for a schedule, as the current user (who must be its owner); records the outcome on the schedule
create or replace function private.take_export(p_export_id uuid, p_trigger text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.scheduled_exports; v_s record; v_file uuid;
begin
  select * into v_e from public.scheduled_exports where id = p_export_id for update;
  if v_e.id is null then raise exception 'Schedule not found' using errcode = 'P0002'; end if;
  if v_e.owner_id is distinct from auth.uid() then raise exception 'Not your schedule' using errcode = '42501'; end if;
  if not coalesce(private.has_permission('management.read', null), false) then
    raise exception 'You no longer have access to the management reports' using errcode = '42501';
  end if;
  select * into v_s from private.export_snapshot(v_e.report);
  insert into public.scheduled_export_files (export_id, owner_id, report, title, trigger, columns, rows, row_count)
  values (v_e.id, v_e.owner_id, v_e.report, v_s.title, p_trigger, v_s.columns, v_s.rows, jsonb_array_length(v_s.rows))
  returning id into v_file;
  update public.scheduled_exports set last_run_on = (now() at time zone 'Asia/Kolkata')::date, last_status = 'ok',
         last_message = 'Saved ' || jsonb_array_length(v_s.rows) || ' rows.', updated_at = now() where id = v_e.id;
  return v_file;
end;
$$;
revoke execute on function private.take_export(uuid, text) from public, anon, authenticated;

create or replace function public.create_scheduled_export(p_report text, p_frequency text, p_run_day integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null or not coalesce(private.has_permission('management.read', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_report is null or p_report not in ('management_overview', 'kpi_scorecard', 'geography_report') then
    raise exception 'Choose a report' using errcode = '22023';
  end if;
  if p_frequency = 'weekly' then
    if p_run_day is null or p_run_day not between 1 and 7 then raise exception 'Choose a day of the week' using errcode = '22023'; end if;
  elsif p_frequency = 'monthly' then
    if p_run_day is null or p_run_day not between 1 and 28 then raise exception 'Choose a day from 1 to 28' using errcode = '22023'; end if;
  else
    raise exception 'Choose weekly or monthly' using errcode = '22023';
  end if;
  if (select count(*) from public.scheduled_exports where owner_id = v_uid and status = 'active') >= 10 then
    raise exception 'You can keep up to 10 active schedules' using errcode = '23514';
  end if;
  if exists (select 1 from public.scheduled_exports where owner_id = v_uid and status = 'active' and report = p_report
              and frequency = p_frequency and run_day = p_run_day) then
    raise exception 'You already have this schedule' using errcode = '23505';
  end if;
  insert into public.scheduled_exports (owner_id, report, frequency, run_day) values (v_uid, p_report, p_frequency, p_run_day)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.set_scheduled_export_active(p_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_active is null then raise exception 'Choose stop or resume' using errcode = '22023'; end if;
  update public.scheduled_exports set status = case when p_active then 'active' else 'stopped' end, updated_at = now()
   where id = p_id and owner_id = auth.uid();
  if not found then raise exception 'Schedule not found' using errcode = 'P0002'; end if;
end;
$$;

-- make a copy now, whatever the day (owner only; does not need the background job to be on)
create or replace function public.run_scheduled_export_now(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  return private.take_export(p_id, 'manual');
end;
$$;

-- may the schedules run by themselves? (so the page can say so)
create or replace function public.scheduled_exports_job_on()
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('management.read', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return coalesce((select enabled from public.background_jobs where job_key = 'scheduled_exports'), false);
end;
$$;

-- the daily job (service role only): makes the copies that are due today (India date), each as its owner
create or replace function public.scheduled_exports_run_due()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Kolkata')::date; r record; v_made integer := 0; v_failed integer := 0;
begin
  for r in
    select e.id, e.owner_id from public.scheduled_exports e
     where e.status = 'active' and e.last_run_on is distinct from v_today
       and ((e.frequency = 'weekly' and extract(isodow from v_today) = e.run_day)
         or (e.frequency = 'monthly' and extract(day from v_today) = e.run_day))
     order by e.created_at
  loop
    -- act as the owner for this one schedule, so the report shows exactly what that person may see
    perform set_config('request.jwt.claim.sub', r.owner_id::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', r.owner_id, 'role', 'authenticated')::text, true);
    begin
      perform private.take_export(r.id, 'schedule');
      v_made := v_made + 1;
    exception when others then
      v_failed := v_failed + 1;
      update public.scheduled_exports set last_run_on = v_today, last_status = 'error', last_message = left(sqlerrm, 300), updated_at = now()
       where id = r.id;
    end;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  return jsonb_build_object('made', v_made, 'failed', v_failed);
end;
$$;

revoke execute on function public.create_scheduled_export(text, text, integer), public.set_scheduled_export_active(uuid, boolean),
  public.run_scheduled_export_now(uuid), public.scheduled_exports_job_on() from public, anon;
grant execute on function public.create_scheduled_export(text, text, integer), public.set_scheduled_export_active(uuid, boolean),
  public.run_scheduled_export_now(uuid), public.scheduled_exports_job_on() to authenticated;
revoke execute on function public.scheduled_exports_run_due() from public, anon, authenticated;
grant execute on function public.scheduled_exports_run_due() to service_role;
