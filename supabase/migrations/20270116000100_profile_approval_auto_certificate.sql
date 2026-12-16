-- Phase 53 (proposed design PD-13.9, PD-09.4): profile approval before enrolment, and an automatic certificate on passing the final exam.

-- ---------------------------------------------------------------- profile approval
-- Every person's profile needs an administrator's approval before they can enrol. Existing accounts are approved
-- by this migration (they were already working); NEW sign-ups start pending.
alter table public.profiles
  add column approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  add column approval_decided_by uuid references auth.users (id) on delete set null,
  add column approval_decided_at timestamptz,
  add column approval_note text check (approval_note is null or char_length(approval_note) <= 1000);

update public.profiles
   set approval_status = 'approved', approval_decided_at = now(), approval_note = 'Account existed before profile approval was introduced';

create index profiles_approval_idx on public.profiles (approval_status);
create index profiles_approval_decided_by_idx on public.profiles (approval_decided_by);

-- People waiting for a decision (or decided), for the administrators who may assign roles in the person's organisation.
create or replace function public.list_profile_approvals(p_status text default 'pending')
returns table (user_id uuid, stdp_id text, full_name text, email text, joined_at timestamptz, approval_status text,
               approval_note text, approval_decided_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  return query
  select p.id, p.stdp_id, p.full_name, p.email, p.created_at, p.approval_status, p.approval_note, p.approval_decided_at
    from public.profiles p
   where (p_status is null or p.approval_status = p_status)
     and p.id <> auth.uid()
     and coalesce(private.has_permission('admin.roles.assign', private.passport_organisation(p.id)), false)
   order by p.created_at desc;
end;
$$;
revoke execute on function public.list_profile_approvals(text) from public, anon;
grant execute on function public.list_profile_approvals(text) to authenticated;

create or replace function public.review_profile(p_user_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_status text;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then raise exception 'You cannot approve your own profile' using errcode = '42501'; end if;
  if p_approve is null then raise exception 'Choose approve or reject' using errcode = '22023'; end if;
  v_org := private.passport_organisation(p_user_id);
  if v_org is null or not coalesce(private.has_permission('admin.roles.assign', v_org), false) then
    raise exception 'Not authorised to review this profile' using errcode = '42501';
  end if;
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Give a short reason when rejecting' using errcode = '22023';
  end if;
  select approval_status into v_status from public.profiles where id = p_user_id for update;
  if v_status is null then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  update public.profiles
     set approval_status = case when p_approve then 'approved' else 'rejected' end,
         approval_decided_by = auth.uid(), approval_decided_at = now(),
         approval_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_user_id;
  if p_approve then
    perform private.notify(p_user_id, 'profile.approved', 'Your profile is approved',
      'You can now enrol in courses.', '/participant/courses');
  else
    perform private.notify(p_user_id, 'profile.rejected', 'Your profile was not approved', left(btrim(p_note), 300), '/participant/courses');
  end if;
end;
$$;
revoke execute on function public.review_profile(uuid, boolean, text) from public, anon;
grant execute on function public.review_profile(uuid, boolean, text) to authenticated;

-- Approving a student request also approves the profile (an administrator has just checked the ID card).
create or replace function private.approve_profile_on_student_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.profiles
       set approval_status = 'approved', approval_decided_by = new.decided_by, approval_decided_at = now(),
           approval_note = coalesce(approval_note, 'Approved with the student request')
     where id = new.user_id and approval_status <> 'approved';
  end if;
  return new;
end;
$$;
revoke execute on function private.approve_profile_on_student_approval() from public, anon, authenticated;
create trigger student_requests_approve_profile after update of status on public.student_requests
  for each row execute function private.approve_profile_on_student_approval();

-- Enrolment now needs an approved profile.
create or replace function public.request_enrolment(p_programme_id uuid)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_row public.enrolments; v_approval text;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not private.has_permission('learning.enrol', v_org) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select approval_status into v_approval from public.profiles where id = auth.uid();
  if v_approval is distinct from 'approved' then
    raise exception 'Your profile must be approved by an administrator before you can enrol' using errcode = '42501';
  end if;
  select * into v_prog from public.programmes where id = p_programme_id;
  if v_prog.id is null or v_prog.status <> 'published' then
    raise exception 'This programme is not open for enrolment' using errcode = '23514';
  end if;
  insert into public.enrolments (programme_id, participant_id, organisation_id)
  values (p_programme_id, auth.uid(), v_org) returning * into v_row;
  perform private.notify_org_managers(v_org, 'learning.enrolments.manage', 'enrolment.requested',
    'Enrolment requested: ' || v_prog.name, '/admin/enrolments');
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- automatic certificate
-- Passing the FINAL exam issues the certificate at once. No administrator approval. Called from finish_exam.
create or replace function private.auto_issue_certificate(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_cert public.certificates; v_name text;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id for update;
  if v_e.id is null or v_e.status <> 'active' then return null; end if;
  if exists (select 1 from public.certificates where enrolment_id = v_e.id and status = 'issued') then return null; end if;
  insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by)
  values ('STDP-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.certificate_seq')::text, 6, '0'),
          v_e.participant_id, v_e.id, v_e.programme_id, v_e.organisation_id, v_e.participant_id)
  returning * into v_cert;
  insert into public.certificate_skills (certificate_id, skill_id, level)
  select v_cert.id, ps.skill_id, ps.level from public.programme_skills ps where ps.programme_id = v_e.programme_id and ps.status = 'active';
  update public.enrolments set status = 'completed', completed_at = now() where id = v_e.id;
  select name into v_name from public.programmes where id = v_e.programme_id;
  perform private.notify(v_e.participant_id, 'certificate.issued', 'Certificate issued: ' || v_name, v_cert.certificate_number, '/participant/certification');
  return v_cert.id;
end;
$$;
revoke execute on function private.auto_issue_certificate(uuid) from public, anon, authenticated;

-- Scoring, now issuing the certificate when the final exam is passed.
create or replace function private.finish_exam(p_attempt_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.exam_attempts; v_as public.assessments;
  v_raw numeric; v_total numeric; v_scaled numeric; v_res uuid; v_drawn boolean; v_best numeric; v_make_current boolean := true;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if v_a.status <> 'in_progress' then return v_a; end if;
  select * into v_as from public.assessments where id = v_a.assessment_id;
  v_drawn := exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id);
  if v_drawn then
    select coalesce(sum(q.marks), 0) into v_total
      from public.exam_attempt_questions s join public.assessment_questions q on q.id = s.question_id where s.attempt_id = p_attempt_id;
    select coalesce(sum(q.marks), 0) into v_raw
      from public.exam_answers x
      join public.exam_attempt_questions s on s.attempt_id = x.attempt_id and s.question_id = x.question_id
      join public.assessment_questions q on q.id = x.question_id
      join public.assessment_options o on o.id = x.option_id and o.is_correct
     where x.attempt_id = p_attempt_id;
  else
    select coalesce(sum(q.marks), 0) into v_total
      from public.assessment_questions q where q.assessment_id = v_a.assessment_id and q.status = 'active';
    select coalesce(sum(q.marks), 0) into v_raw
      from public.exam_answers x
      join public.assessment_questions q on q.id = x.question_id and q.status = 'active'
      join public.assessment_options o on o.id = x.option_id and o.is_correct
     where x.attempt_id = p_attempt_id;
  end if;
  v_scaled := case when v_total = 0 then 0 else round(v_raw / v_total * v_as.max_score, 2) end;
  if v_as.draw_count is not null then
    -- unlimited attempts: the BEST score stays current
    select score into v_best from public.assessment_results
     where assessment_id = v_a.assessment_id and enrolment_id = v_a.enrolment_id and is_current;
    v_make_current := v_best is null or v_scaled >= v_best;
  end if;
  if v_make_current then
    update public.assessment_results set is_current = false
     where assessment_id = v_a.assessment_id and enrolment_id = v_a.enrolment_id and is_current;
  end if;
  insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id, notes, is_current)
  values (v_a.assessment_id, v_a.enrolment_id, v_a.participant_id, v_a.organisation_id, v_scaled,
          case when v_scaled >= v_as.pass_mark then 'pass'::public.assessment_outcome else 'fail'::public.assessment_outcome end,
          v_a.participant_id, 'Auto-scored online exam: ' || v_raw::text || ' of ' || v_total::text || ' marks', v_make_current)
  returning id into v_res;
  update public.exam_attempts
     set status = 'submitted', submitted_at = least(now(), coalesce(expires_at, now())),
         raw_score = v_raw, total_marks = v_total, result_id = v_res
   where id = p_attempt_id returning * into v_a;
  perform private.notify(v_a.participant_id, 'assessment.recorded', 'Exam result: ' || v_as.title, null, '/participant/exams');
  -- The FINAL exam (a drawn paper) issues the certificate at once when it is passed, with no administrator approval.
  if v_as.draw_count is not null and v_scaled >= v_as.pass_mark then
    perform private.auto_issue_certificate(v_a.enrolment_id);
  end if;
  return v_a;
end;
$$;
revoke execute on function private.finish_exam(uuid) from public, anon, authenticated;
