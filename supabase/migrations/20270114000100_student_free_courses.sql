-- Phase 50: courses free for students (PD-13.8, proposed design: the Project Authority's request in chat; NOT an approved numbered decision).
--   * A course can be marked "free for students". Only people an administrator has approved as students get it free.
--   * A student signs up (or later asks) with the institution; the request goes to administrators; approval grants the Student role.
--   * For an approved student's enrolment in a free-for-students course, the draft invoice is for 0 (a fee must still exist for the others).
--   * Nobody can make themselves a student: the role is granted only by an administrator who can assign roles.

alter table public.programmes add column free_for_students boolean not null default false;
grant insert (free_for_students) on public.programmes to authenticated;
grant update (free_for_students) on public.programmes to authenticated;

create table public.student_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  institution     text not null check (char_length(btrim(institution)) between 2 and 200),
  details         text check (details is null or char_length(details) <= 500),
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_note   text check (decision_note is null or char_length(decision_note) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create unique index student_requests_one_pending_idx on public.student_requests (user_id) where status = 'pending';
create index student_requests_user_idx on public.student_requests (user_id);
create index student_requests_org_idx on public.student_requests (organisation_id);
create index student_requests_decided_by_idx on public.student_requests (decided_by);
create index student_requests_created_by_idx on public.student_requests (created_by);
create index student_requests_updated_by_idx on public.student_requests (updated_by);

alter table public.student_requests enable row level security;
revoke all on public.student_requests from anon, authenticated;
grant select on public.student_requests to authenticated;
create policy student_requests_select on public.student_requests for select to authenticated
  using (user_id = (select auth.uid()) or coalesce(private.has_permission('admin.roles.assign', organisation_id), false));

create trigger student_requests_metadata before insert or update on public.student_requests
  for each row execute function private.set_record_metadata();
create trigger student_requests_audit after insert or update or delete on public.student_requests
  for each row execute function private.audit_row_change();

create or replace function private.is_student(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
      and (mr.effective_to is null or mr.effective_to > now())
    join public.roles r on r.id = mr.role_id and r.code = 'student'
    where m.user_id = p_user and m.status = 'active'
  );
$$;
revoke execute on function private.is_student(uuid) from public, anon, authenticated;

create or replace function private.create_student_request(p_user uuid, p_institution text, p_details text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid;
begin
  select organisation_id into v_org from public.organisation_memberships
   where user_id = p_user and status = 'active' order by created_at limit 1;
  if v_org is null then return null; end if;
  if private.is_student(p_user) then return null; end if;
  if exists (select 1 from public.student_requests where user_id = p_user and status = 'pending') then return null; end if;
  insert into public.student_requests (user_id, organisation_id, institution, details, created_by)
  values (p_user, v_org, left(btrim(p_institution), 200), nullif(left(btrim(coalesce(p_details, '')), 500), ''), p_user)
  returning id into v_id;
  perform private.notify_org_managers(v_org, 'admin.roles.assign', 'student.requested',
    'Student request: ' || left(btrim(p_institution), 100), '/admin/student-requests');
  return v_id;
end;
$$;
revoke execute on function private.create_student_request(uuid, text, text) from public, anon, authenticated;

create or replace function public.request_student_status(p_institution text, p_details text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_institution, ''))) < 2 then
    raise exception 'Enter the name of your school, college or university' using errcode = '22023';
  end if;
  if private.is_student(v_uid) then raise exception 'You already have student status' using errcode = '23505'; end if;
  if exists (select 1 from public.student_requests where user_id = v_uid and status = 'pending') then
    raise exception 'Your student request is already waiting for review' using errcode = '23505';
  end if;
  v_id := private.create_student_request(v_uid, p_institution, p_details);
  if v_id is null then raise exception 'Join an organisation first' using errcode = '23514'; end if;
  return v_id;
end;
$$;
revoke execute on function public.request_student_status(text, text) from public, anon;
grant execute on function public.request_student_status(text, text) to authenticated;

create or replace function public.review_student_request(p_request_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.student_requests; v_role uuid;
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
    perform private.notify(v_r.user_id, 'student.approved', 'Student status approved',
      'Courses marked free for students are now free for you.', '/participant/learning');
  else
    perform private.notify(v_r.user_id, 'student.rejected', 'Student request not approved',
      left(btrim(p_note), 300), '/participant/student-status');
  end if;
end;
$$;
revoke execute on function public.review_student_request(uuid, boolean, text) from public, anon;
grant execute on function public.review_student_request(uuid, boolean, text) to authenticated;

-- A student sign-up carries only the institution in the sign-up metadata. That creates a PENDING request, never the role.
-- Named so that it fires after on_auth_user_created (the membership exists by then).
create or replace function private.handle_student_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'student_institution', '') <> '' then
    perform private.create_student_request(new.id, new.raw_user_meta_data ->> 'student_institution', null);
  end if;
  return new;
end;
$$;
revoke execute on function private.handle_student_signup() from public, anon, authenticated;
create trigger on_auth_user_created_student
  after insert on auth.users
  for each row execute function private.handle_student_signup();

-- The invoice drafted for an active enrolment: 0 for an approved student on a free-for-students course, the fee otherwise.
create or replace function private.draft_enrolment_invoice(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee public.programme_fees; v_prog public.programmes; v_inv uuid; v_free boolean;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then return null; end if;
  select * into v_fee from public.programme_fees
   where programme_id = v_e.programme_id and status = 'active'
   order by (organisation_id = v_e.organisation_id) desc, created_at desc limit 1;
  if v_fee.id is null then return null; end if;
  if exists (select 1 from public.invoices where enrolment_id = v_e.id and status <> 'void') then return null; end if;
  select * into v_prog from public.programmes where id = v_e.programme_id;
  v_free := v_prog.free_for_students and private.is_student(v_e.participant_id);
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, created_by)
  values (v_fee.organisation_id, v_e.participant_id, v_e.id, v_fee.currency, auth.uid()) returning id into v_inv;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
  values (v_inv,
          left('Programme fee: ' || v_prog.name || case when v_free then ' (free for students)' else '' end, 300),
          1, case when v_free then 0 else v_fee.amount end);
  perform private.notify_org_managers(v_fee.organisation_id, 'commercial.manage', 'invoice.drafted',
    'Draft invoice ready: ' || v_prog.name, '/finance/invoices');
  return v_inv;
end;
$$;
revoke execute on function private.draft_enrolment_invoice(uuid) from public, anon, authenticated;
