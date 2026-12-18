-- Phase 74 — proposed designs PD-13.13 (student status renewal and ID card removal) and PD-16.1 (background jobs).
-- Built on the Project Authority's instruction of 18 Dec 2026: "status that has to be renewed. delete the photo of id card after 6 months."
-- The renewal period of 12 months is MY ASSUMPTION (the Project Authority gave no figure) and is a single constant below.
--   * Approval grants the Student role for 12 months. After that the role has ended and the person asks again with a new card.
--     A person may ask again during the last 30 days. Approved decisions are kept; only the card photo is removed.
--   * The photo of an ID card is removed 6 months after the request was decided (approved or rejected), by a background job.
--     Storage files can only be removed through the Storage API, so the job calls the Edge Function `run-jobs`.
--   * Each job has an on/off switch (Super Administrator) and every run is logged. Jobs start OFF.
--   * Existing students who had no end date are given 12 months from this migration.

alter table public.student_requests add column id_card_removed_at timestamptz;

-- ---- background jobs: switches and run log
create table public.background_jobs (
  job_key      text primary key check (job_key in ('student_id_card_cleanup', 'student_status_expiry_notice')),
  description  text not null,
  enabled      boolean not null default false,
  last_run_at  timestamptz,
  last_status  text check (last_status is null or last_status in ('ok', 'error')),
  last_message text check (last_message is null or char_length(last_message) <= 500),
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);
create index background_jobs_updated_by_idx on public.background_jobs (updated_by);
insert into public.background_jobs (job_key, description) values
  ('student_id_card_cleanup', 'Remove the photo of a student ID card 6 months after the request was decided.'),
  ('student_status_expiry_notice', 'Tell a student 30 days before their student status ends, so they can renew.');

create table public.background_job_runs (
  id          uuid primary key default gen_random_uuid(),
  job_key     text not null references public.background_jobs (job_key) on delete restrict,
  started_at  timestamptz not null default now(),
  trigger     text not null check (trigger in ('schedule', 'manual')),
  run_by      uuid references auth.users (id) on delete set null,
  status      text not null check (status in ('ok', 'error')),
  processed   integer not null default 0 check (processed >= 0),
  message     text check (message is null or char_length(message) <= 500)
);
create index background_job_runs_job_idx on public.background_job_runs (job_key, started_at desc);
create index background_job_runs_run_by_idx on public.background_job_runs (run_by);

create trigger background_jobs_audit after insert or update or delete on public.background_jobs for each row execute function private.audit_row_change();

alter table public.background_jobs enable row level security;
alter table public.background_job_runs enable row level security;
revoke all on public.background_jobs, public.background_job_runs from anon, authenticated;
grant select on public.background_jobs, public.background_job_runs to authenticated;
create policy background_jobs_select on public.background_jobs for select to authenticated
  using (coalesce(private.has_permission('automation.run', null), false));
create policy background_job_runs_select on public.background_job_runs for select to authenticated
  using (coalesce(private.has_permission('automation.run', null), false));

create or replace function public.set_background_job_enabled(p_job text, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can switch background jobs' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  update public.background_jobs set enabled = p_enabled, updated_at = now(), updated_by = auth.uid() where job_key = p_job;
  if not found then raise exception 'Unknown job' using errcode = 'P0002'; end if;
end;
$$;

-- may the signed-in person run the jobs by hand? (used by the Edge Function)
create or replace function public.background_jobs_can_run()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_permission('platform.administer', null), false);
$$;

-- how many ID card photos are waiting to be removed (shown before a job is switched on)
create or replace function public.student_id_cards_due_count()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('automation.run', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return (select count(*)::integer from public.student_requests r
           where r.id_card_path is not null and r.id_card_removed_at is null
             and r.status in ('approved', 'rejected') and r.decided_at < now() - interval '6 months');
end;
$$;

-- ---- functions used only by the Edge Function (service role); nobody signed in can call them
create or replace function public.background_cron_check(p_secret text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v_ok boolean := false;
begin
  if p_secret is null or char_length(p_secret) < 20 or to_regclass('vault.decrypted_secrets') is null then return false; end if;
  execute 'select exists (select 1 from vault.decrypted_secrets where name = ''cron_secret'' and decrypted_secret = $1)' into v_ok using p_secret;
  return coalesce(v_ok, false);
end;
$$;

create or replace function public.background_job_enabled(p_job text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.background_jobs where job_key = p_job), false);
$$;

create or replace function public.student_id_cards_due(p_limit integer default 100)
returns table (request_id uuid, path text) language sql stable security definer set search_path = '' as $$
  select r.id, r.id_card_path from public.student_requests r
   where r.id_card_path is not null and r.id_card_removed_at is null
     and r.status in ('approved', 'rejected') and r.decided_at < now() - interval '6 months'
   order by r.decided_at limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

create or replace function public.student_id_cards_mark_removed(p_ids uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  update public.student_requests
     set id_card_path = null, id_card_removed_at = now()
   where id = any (p_ids) and id_card_path is not null and id_card_removed_at is null
     and status in ('approved', 'rejected') and decided_at < now() - interval '6 months';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- tell students whose status ends within 30 days (once for each period of status)
create or replace function public.student_status_expiry_notices()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer := 0; r record;
begin
  for r in
    select m.user_id, mr.effective_to
      from public.membership_roles mr
      join public.roles ro on ro.id = mr.role_id and ro.code = 'student'
      join public.organisation_memberships m on m.id = mr.membership_id and m.status = 'active'
     where mr.status = 'active' and mr.effective_to > now() and mr.effective_to <= now() + interval '30 days'
       and not exists (select 1 from public.notifications n
                        where n.user_id = m.user_id and n.kind = 'student.expiring' and n.created_at > mr.effective_to - interval '31 days')
  loop
    perform private.notify(r.user_id, 'student.expiring', 'Your student status ends on ' || to_char(r.effective_to, 'DD Mon YYYY'),
      'Send a new request with your current ID card to keep courses free for students.', '/participant/student-status');
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

create or replace function public.background_job_record(p_job text, p_status text, p_processed integer, p_message text, p_trigger text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.background_job_runs (job_key, trigger, run_by, status, processed, message)
  values (p_job, p_trigger, p_user, p_status, greatest(coalesce(p_processed, 0), 0), left(p_message, 500));
  update public.background_jobs set last_run_at = now(), last_status = p_status, last_message = left(p_message, 500) where job_key = p_job;
end;
$$;

-- ---- student status: 12 months, renewable
create or replace function private.student_valid_until(p_user uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(mr.effective_to)
    from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
    join public.roles r on r.id = mr.role_id and r.code = 'student'
   where m.user_id = p_user and m.status = 'active';
$$;
revoke execute on function private.student_valid_until(uuid) from public, anon, authenticated;

create or replace function public.my_student_status()
returns table (is_student boolean, valid_until timestamptz, can_renew boolean)
language sql stable security definer set search_path = '' as $$
  select private.is_student((select auth.uid())),
         private.student_valid_until((select auth.uid())),
         (not private.is_student((select auth.uid())))
           or coalesce(private.student_valid_until((select auth.uid())) <= now() + interval '30 days', false);
$$;

create or replace function public.review_student_request(p_request_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.student_requests; v_role uuid; v_end timestamptz;
begin
  select * into v_r from public.student_requests where id = p_request_id for update;
  if v_r.id is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('admin.roles.assign', v_r.organisation_id), false) then
    raise exception 'Not authorised to review student requests' using errcode = '42501';
  end if;
  if v_r.user_id = auth.uid() then raise exception 'You cannot review your own request' using errcode = '42501'; end if;
  if v_r.status <> 'pending' then raise exception 'This request has already been decided' using errcode = '23514'; end if;
  if p_approve is null then raise exception 'Choose approve or reject' using errcode = '22023'; end if;
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Give a short reason when rejecting' using errcode = '22023';
  end if;
  update public.student_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_r.id;
  if p_approve then
    select id into v_role from public.roles where code = 'student' and status = 'active';
    if v_role is null then raise exception 'The Student role is not available' using errcode = '23514'; end if;
    perform private.grant_membership_role(v_r.user_id, v_r.organisation_id, v_role, auth.uid());
    -- 12 months from today (the renewal period is a proposed figure); renewing moves an earlier end date forward
    v_end := now() + interval '12 months';
    update public.membership_roles mr set effective_to = v_end
      from public.organisation_memberships m
     where mr.membership_id = m.id and m.user_id = v_r.user_id and m.organisation_id = v_r.organisation_id
       and mr.role_id = v_role and mr.status = 'active';
    perform private.notify(v_r.user_id, 'student.approved', 'Student status approved',
      'Courses marked free for students are free for you until ' || to_char(v_end, 'DD Mon YYYY') || '.', '/participant/learning');
  else
    perform private.notify(v_r.user_id, 'student.rejected', 'Student request not approved',
      left(btrim(p_note), 300), '/participant/student-status');
  end if;
end;
$$;

-- same checks as before, except a student may ask again during the last 30 days of their status
create or replace function public.request_student_status(p_institution text, p_course text, p_id_path text, p_id_name text, p_id_size integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_org uuid; v_id uuid; v_until timestamptz;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_institution, ''))) < 2 then raise exception 'Enter the name of your school, college or university' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_course, ''))) < 2 then raise exception 'Enter your course' using errcode = '22023'; end if;
  v_until := private.student_valid_until(v_uid);
  if private.is_student(v_uid) and (v_until is null or v_until > now() + interval '30 days') then
    raise exception 'You already have student status' using errcode = '23505';
  end if;
  if exists (select 1 from public.student_requests where user_id = v_uid and status = 'pending') then
    raise exception 'Your student request is already waiting for review' using errcode = '23505';
  end if;
  if p_id_path is null or left(p_id_path, char_length(v_uid::text) + 1) <> v_uid::text || '/' then
    raise exception 'The ID card is not stored under your account' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_id_name, ''))) not between 1 and 200 then
    raise exception 'A file name is required' using errcode = '22023';
  end if;
  if p_id_size is null or p_id_size not between 1 and 5242880 then
    raise exception 'The ID card must be between 1 byte and 5 MB' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'student-ids' and o.name = p_id_path) then
    raise exception 'The ID card has not been uploaded' using errcode = 'P0002';
  end if;
  select organisation_id into v_org from public.organisation_memberships
   where user_id = v_uid and status = 'active' order by created_at limit 1;
  if v_org is null then raise exception 'Join an organisation first' using errcode = '23514'; end if;
  insert into public.student_requests (user_id, organisation_id, institution, course, id_card_path, id_card_name, id_card_size, created_by)
  values (v_uid, v_org, left(btrim(p_institution), 200), left(btrim(p_course), 200), p_id_path, btrim(p_id_name), p_id_size, v_uid)
  returning id into v_id;
  perform private.notify_org_managers(v_org, 'admin.roles.assign', 'student.requested',
    'Student request: ' || left(btrim(p_institution), 100), '/admin/student-requests');
  return v_id;
end;
$$;

-- students approved before this change had no end date: give them 12 months from now
update public.membership_roles mr set effective_to = now() + interval '12 months'
  from public.roles r
 where r.id = mr.role_id and r.code = 'student' and mr.status = 'active' and mr.effective_to is null;

revoke execute on function public.set_background_job_enabled(text, boolean), public.background_jobs_can_run(),
  public.student_id_cards_due_count(), public.my_student_status(), public.review_student_request(uuid, boolean, text),
  public.request_student_status(text, text, text, text, integer) from public, anon;
grant execute on function public.set_background_job_enabled(text, boolean), public.background_jobs_can_run(),
  public.student_id_cards_due_count(), public.my_student_status(), public.review_student_request(uuid, boolean, text),
  public.request_student_status(text, text, text, text, integer) to authenticated;
revoke execute on function public.background_cron_check(text), public.background_job_enabled(text), public.student_id_cards_due(integer),
  public.student_id_cards_mark_removed(uuid[]), public.student_status_expiry_notices(),
  public.background_job_record(text, text, integer, text, text, uuid) from public, anon, authenticated;
grant execute on function public.background_cron_check(text), public.background_job_enabled(text), public.student_id_cards_due(integer),
  public.student_id_cards_mark_removed(uuid[]), public.student_status_expiry_notices(),
  public.background_job_record(text, text, integer, text, text, uuid) to service_role;
