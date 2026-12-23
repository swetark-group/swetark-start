-- Phase 81 — proposed design PD-15.10 (student data download for management and administrators).
-- Requested by the Project Authority on 23 Dec 2026: "management and admin can take data of students in Excel and CSV".
--   * New permission students.export, held by Super Administrator, Group Administrator, Organisation Administrator and
--     Management Executive. A person can only download students of organisations where they hold it (a platform role
--     covers every organisation).
--   * One function returns four lists in one call: students (one row each, with profile, student status, learning, exam and
--     certificate summaries), enrolments, exam results and certificates. The app turns them into an Excel file or CSV files.
--   * Every download is recorded in data_export_log (who, when, which organisation, which format, how many rows), and that
--     table is itself audited, so the download shows in the audit trail. Nothing is stored about the file content.
--   * Left out on purpose: payments and invoices (finance roles only), the student ID card file path, passwords or tokens.

insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('students.export', 'M15', 'Download student data', 'Download student profile, learning, exam and certificate data for an organisation as Excel or CSV.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
  from (values ('super_admin'), ('group_admin'), ('organisation_admin'), ('management_executive')) as m(role_code)
  join public.roles r on r.code = m.role_code
  join public.permissions p on p.code = 'students.export';

create table public.data_export_log (
  id              uuid primary key default gen_random_uuid(),
  occurred_at     timestamptz not null default now(),
  actor_id        uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid references public.organisations (id) on delete restrict,
  kind            text not null check (kind in ('students')),
  format          text not null check (format in ('xlsx', 'csv')),
  row_count       integer not null check (row_count >= 0)
);
create index data_export_log_time_idx on public.data_export_log (occurred_at desc);
create index data_export_log_actor_idx on public.data_export_log (actor_id);
create index data_export_log_org_idx on public.data_export_log (organisation_id);
alter table public.data_export_log enable row level security;
revoke all on public.data_export_log from anon, authenticated;
grant select on public.data_export_log to authenticated;
create policy data_export_log_select on public.data_export_log for select to authenticated
  using (
    actor_id = auth.uid()
    or coalesce(private.has_platform_permission('audit.read'), false)
    or (organisation_id is not null and coalesce(private.has_permission('audit.read', organisation_id), false))
  );
create trigger data_export_log_audit after insert on public.data_export_log
  for each row execute function private.audit_row_change();

create or replace function public.export_student_data(p_organisation_id uuid, p_format text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_orgs uuid[];
  v_students jsonb;
  v_enrolments jsonb;
  v_results jsonb;
  v_certificates jsonb;
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_format not in ('xlsx', 'csv') then raise exception 'Unknown format' using errcode = '22023'; end if;

  select coalesce(array_agg(o.id), '{}') into v_orgs
    from public.organisations o
   where (p_organisation_id is null or o.id = p_organisation_id)
     and coalesce(private.has_permission('students.export', o.id), false);
  if cardinality(v_orgs) = 0 then raise exception 'Not authorised' using errcode = '42501'; end if;

  drop table if exists pg_temp.exp_people;
  create temporary table pg_temp.exp_people on commit drop as
    select m.user_id, m.organisation_id,
           bool_or(r.code = 'student' and (mr.effective_to is null or mr.effective_to > now())) as is_student,
           max(case when r.code = 'student' then mr.effective_from end) as student_from,
           max(case when r.code = 'student' then mr.effective_to end) as student_to
      from public.organisation_memberships m
      join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
      join public.roles r on r.id = mr.role_id and r.code in ('participant', 'student')
     where m.status = 'active' and m.organisation_id = any (v_orgs)
     group by m.user_id, m.organisation_id;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name), '[]'::jsonb) into v_students from (
    select p.stdp_id as start_id, p.full_name, p.email, p.phone, p.country_code as country, p.region,
           o.name as organisation, p.account_status::text as account_status, p.approval_status::text as profile_approval,
           p.created_at::date as registered_on,
           case when e.is_student then 'Yes' else 'No' end as student,
           e.student_from::date as student_from, e.student_to::date as student_to,
           sr.institution, sr.course,
           (select count(*) from public.enrolments en where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status in ('active', 'completed')) as enrolments,
           (select count(*) from public.enrolments en where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status = 'completed') as completed,
           (select round(avg(pr.percent), 0) from public.enrolments en, lateral private.progress_row(en.id) pr
             where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status in ('active', 'completed')) as average_progress_percent,
           (select count(*) from public.session_bookings b where b.participant_id = e.user_id and b.organisation_id = e.organisation_id and b.attendance = 'present') as sessions_attended,
           (select count(*) from public.assessment_results ar where ar.participant_id = e.user_id and ar.organisation_id = e.organisation_id and ar.is_current) as results_recorded,
           (select count(*) from public.assessment_results ar where ar.participant_id = e.user_id and ar.organisation_id = e.organisation_id and ar.is_current and ar.outcome = 'pass') as results_passed,
           (select count(*) from public.certificates c where c.participant_id = e.user_id and c.organisation_id = e.organisation_id and c.status = 'issued') as certificates,
           (select string_agg(c.certificate_number, '; ' order by c.issued_at) from public.certificates c where c.participant_id = e.user_id and c.organisation_id = e.organisation_id and c.status = 'issued') as certificate_numbers
      from pg_temp.exp_people e
      join public.profiles p on p.id = e.user_id
      join public.organisations o on o.id = e.organisation_id
      left join lateral (
        select s.institution, s.course from public.student_requests s
         where s.user_id = e.user_id and s.status = 'approved' order by s.decided_at desc nulls last limit 1
      ) sr on true
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.requested_on), '[]'::jsonb) into v_enrolments from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           en.status::text as status, en.requested_at::date as requested_on, en.decided_at::date as decided_on,
           en.completed_at::date as completed_on, pr.percent as progress_percent
      from public.enrolments en
      join pg_temp.exp_people e on e.user_id = en.participant_id and e.organisation_id = en.organisation_id
      join public.profiles p on p.id = en.participant_id
      join public.organisations o on o.id = en.organisation_id
      join public.programmes pg on pg.id = en.programme_id
      left join lateral private.progress_row(en.id) pr on true
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.recorded_on), '[]'::jsonb) into v_results from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           a.title as assessment, ar.score, a.max_score, a.pass_mark, ar.outcome::text as outcome, ar.recorded_at::date as recorded_on
      from public.assessment_results ar
      join pg_temp.exp_people e on e.user_id = ar.participant_id and e.organisation_id = ar.organisation_id
      join public.profiles p on p.id = ar.participant_id
      join public.organisations o on o.id = ar.organisation_id
      join public.assessments a on a.id = ar.assessment_id
      join public.programmes pg on pg.id = a.programme_id
     where ar.is_current
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.issued_on), '[]'::jsonb) into v_certificates from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           c.certificate_number, c.status::text as status, c.issued_at::date as issued_on, c.valid_until::date as valid_until,
           c.revoked_at::date as revoked_on
      from public.certificates c
      join pg_temp.exp_people e on e.user_id = c.participant_id and e.organisation_id = c.organisation_id
      join public.profiles p on p.id = c.participant_id
      join public.organisations o on o.id = c.organisation_id
      join public.programmes pg on pg.id = c.programme_id
  ) x;

  insert into public.data_export_log (actor_id, organisation_id, kind, format, row_count)
  values (auth.uid(), p_organisation_id, 'students', p_format, jsonb_array_length(v_students));

  return jsonb_build_object('students', v_students, 'enrolments', v_enrolments, 'results', v_results, 'certificates', v_certificates);
end;
$$;
revoke execute on function public.export_student_data(uuid, text) from public, anon;
grant execute on function public.export_student_data(uuid, text) to authenticated;
