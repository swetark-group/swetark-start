-- Phase 84 — Programme Administrator limited to assigned programmes (proposed design PD-01.13).
-- Decided by the Project Authority on 24 Dec 2026 (Know-your-roles questionnaire and follow-up):
--   * Only the Super Administrator assigns programmes to a Programme Administrator, and ends an assignment.
--   * A Programme Administrator who creates a programme is assigned to it automatically.
--   * A Programme Administrator sees the list of every programme, but can open and act on assigned programmes only.
--   * Partnerships, faculty applications and tiers, and other things not tied to one programme stay as they were.
--   * Learning pathways and their steps span programmes, so they now need an unrestricted right (Super, Group, Learning Administrator).
-- Every other role keeps exactly what it had: a right held through any role other than Programme Administrator stays unrestricted.
-- Nothing is deleted; assignments end by status and keep their history.

insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('programme.assign', 'M05', 'Assign programmes to Programme Administrators', 'Give a Programme Administrator access to a programme, or end that access.', true);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p where r.code = 'super_admin' and p.code = 'programme.assign';

create table public.programme_assignments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete restrict,
  programme_id uuid not null references public.programmes (id) on delete restrict,
  status       text not null default 'active' check (status in ('active', 'ended')),
  source       text not null default 'assigned' check (source in ('assigned', 'created')),
  assigned_by  uuid references auth.users (id) on delete set null,
  assigned_at  timestamptz not null default now(),
  ended_by     uuid references auth.users (id) on delete set null,
  ended_at     timestamptz,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null,
  check ((status = 'ended') = (ended_at is not null))
);
create unique index programme_assignments_one_active on public.programme_assignments (user_id, programme_id) where status = 'active';
create index programme_assignments_user_idx on public.programme_assignments (user_id);
create index programme_assignments_programme_idx on public.programme_assignments (programme_id);
create index programme_assignments_assigned_by_idx on public.programme_assignments (assigned_by);
create index programme_assignments_ended_by_idx on public.programme_assignments (ended_by);
create index programme_assignments_created_by_idx on public.programme_assignments (created_by);
create index programme_assignments_updated_by_idx on public.programme_assignments (updated_by);
alter table public.programme_assignments enable row level security;
revoke all on public.programme_assignments from anon, authenticated;
create trigger programme_assignments_metadata before insert or update on public.programme_assignments
  for each row execute function private.set_record_metadata();
create trigger programme_assignments_audit after insert or update or delete on public.programme_assignments
  for each row execute function private.audit_row_change();

-- ------------------------------------------------------------------------------------------------------------
-- Helpers
-- ------------------------------------------------------------------------------------------------------------
-- A right held through any role other than Programme Administrator (or through the developer account): never restricted.
create or replace function private.has_unscoped_permission(p_code text, p_org uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.organisation_memberships m
      join public.organisations o     on o.id = m.organisation_id
      join public.membership_roles mr on mr.membership_id = m.id
      join public.roles r             on r.id = mr.role_id
      join public.role_permissions rp on rp.role_id = r.id
      join public.permissions p       on p.id = rp.permission_id
     where m.user_id = auth.uid()
       and private.current_account_active()
       and m.status = 'active'
       and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now())
       and mr.status = 'active'
       and mr.effective_from <= now() and (mr.effective_to is null or mr.effective_to > now())
       and o.status = 'active' and r.status = 'active' and p.status = 'active'
       and r.code <> 'programme_admin'
       and p.code = p_code
       and (not p.is_privileged or private.mfa_satisfied())
       and (r.scope = 'platform' or p_org is null or m.organisation_id = p_org)
  ) or (
    private.is_developer()
    and exists (select 1 from public.permissions p where p.code = p_code and p.status = 'active' and (not p.is_privileged or private.mfa_satisfied()))
  );
$$;

-- The right applies to this programme: held without restriction, or held as Programme Administrator AND assigned to the programme.
create or replace function private.has_programme_permission(p_code text, p_org uuid, p_programme uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_unscoped_permission(p_code, p_org), false)
      or (p_programme is not null
          and coalesce(private.has_permission(p_code, p_org), false)
          and exists (select 1 from public.programme_assignments a
                       where a.user_id = auth.uid() and a.programme_id = p_programme and a.status = 'active'));
$$;

create or replace function private.programme_of_enrolment(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select programme_id from public.enrolments where id = p_id; $$;
create or replace function private.programme_of_assessment(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select programme_id from public.assessments where id = p_id; $$;
create or replace function private.programme_of_attempt(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.programme_id from public.exam_attempts t join public.assessments a on a.id = t.assessment_id where t.id = p_id; $$;
create or replace function private.programme_of_chapter(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select programme_id from public.exam_chapters where id = p_id; $$;
create or replace function private.programme_of_question(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce((select c.programme_id from public.exam_chapters c where c.id = q.chapter_id),
                  (select a.programme_id from public.assessments a where a.id = q.assessment_id))
    from public.assessment_questions q where q.id = p_id; $$;
create or replace function private.programme_of_course(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select programme_id from public.courses where id = p_id; $$;
create or replace function private.programme_of_session(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.programme_id from public.course_sessions s join public.courses c on c.id = s.course_id where s.id = p_id; $$;
create or replace function private.programme_of_booking(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select private.programme_of_session(b.session_id) from public.session_bookings b where b.id = p_id; $$;
create or replace function private.programme_of_allocation(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.programme_id from public.faculty_allocations f join public.courses c on c.id = f.course_id where f.id = p_id; $$;
create or replace function private.programme_of_plan(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select private.programme_of_chapter(r.chapter_id) from public.remedial_plans r where r.id = p_id; $$;
create or replace function private.programme_of_nomination(p_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$ select programme_id from public.partner_nominations where id = p_id; $$;
-- Course materials are stored as <programme id>/<chapter id>/<file>.
create or replace function private.programme_of_material_path(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', 1)::uuid end; $$;

do $$
declare f text;
begin
  foreach f in array array[
    'private.has_unscoped_permission(text, uuid)', 'private.has_programme_permission(text, uuid, uuid)',
    'private.programme_of_enrolment(uuid)', 'private.programme_of_assessment(uuid)', 'private.programme_of_attempt(uuid)',
    'private.programme_of_chapter(uuid)', 'private.programme_of_question(uuid)', 'private.programme_of_course(uuid)',
    'private.programme_of_session(uuid)', 'private.programme_of_booking(uuid)', 'private.programme_of_allocation(uuid)',
    'private.programme_of_plan(uuid)', 'private.programme_of_nomination(uuid)', 'private.programme_of_material_path(text)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- A Programme Administrator who creates a programme is assigned to it automatically.
create or replace function private.assign_creator_to_programme() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not coalesce(private.has_unscoped_permission('learning.manage', null), false)
     and coalesce(private.has_permission('learning.manage', null), false) then
    insert into public.programme_assignments (user_id, programme_id, source, assigned_by)
    values (auth.uid(), new.id, 'created', auth.uid()) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger programmes_assign_creator after insert on public.programmes
  for each row execute function private.assign_creator_to_programme();

-- ------------------------------------------------------------------------------------------------------------
-- Assignment screen functions (Super Administrator)
-- ------------------------------------------------------------------------------------------------------------
create or replace function private.programme_assign_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) or not coalesce(private.mfa_satisfied(), false)
     or not coalesce(private.has_permission('programme.assign', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.programme_assign_guard() from public, anon;
grant execute on function private.programme_assign_guard() to authenticated;

-- People who hold the Programme Administrator role, with the programmes they are assigned to.
create or replace function public.programme_admin_overview()
returns table (user_id uuid, stdp_id text, full_name text, assignment_id uuid, programme_id uuid, programme_name text, source text, assigned_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.programme_assign_guard();
  return query
  with pa as (
    select distinct m.user_id as uid
      from public.organisation_memberships m
      join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
      join public.roles r on r.id = mr.role_id and r.code = 'programme_admin'
     where m.status = 'active')
  select pr.id, pr.stdp_id::text, pr.full_name::text, a.id, a.programme_id, p.name::text, a.source, a.assigned_at
    from pa join public.profiles pr on pr.id = pa.uid
    left join public.programme_assignments a on a.user_id = pa.uid and a.status = 'active'
    left join public.programmes p on p.id = a.programme_id
   order by pr.full_name, p.name;
end;
$$;

create or replace function public.assign_programme(p_user uuid, p_programme uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.programme_assign_guard();
  if not exists (select 1 from public.organisation_memberships m
                   join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
                   join public.roles r on r.id = mr.role_id and r.code = 'programme_admin'
                  where m.user_id = p_user and m.status = 'active') then
    raise exception 'That person is not a Programme Administrator' using errcode = '23514';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  select id into v_id from public.programme_assignments where user_id = p_user and programme_id = p_programme and status = 'active';
  if v_id is not null then return v_id; end if;
  insert into public.programme_assignments (user_id, programme_id, source, assigned_by)
  values (p_user, p_programme, 'assigned', auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.end_programme_assignment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.programme_assign_guard();
  update public.programme_assignments set status = 'ended', ended_at = now(), ended_by = auth.uid()
   where id = p_id and status = 'active';
  if not found then raise exception 'Assignment not found or already ended' using errcode = 'P0002'; end if;
end;
$$;

-- What the caller may act on: the programmes assigned to them (used by the screens to explain limits).
create or replace function public.my_programme_assignments()
returns table (programme_id uuid, programme_name text, source text, assigned_at timestamptz, unrestricted boolean)
language sql stable security definer set search_path = '' as $$
  select a.programme_id, p.name::text, a.source, a.assigned_at, false
    from public.programme_assignments a join public.programmes p on p.id = a.programme_id
   where auth.uid() is not null and a.user_id = auth.uid() and a.status = 'active'
  union all
  select null::uuid, null::text, null::text, null::timestamptz, true
   where auth.uid() is not null and coalesce(private.has_unscoped_permission('learning.manage', null), false)
  order by 2;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.programme_admin_overview()', 'public.assign_programme(uuid, uuid)',
                           'public.end_programme_assignment(uuid)', 'public.my_programme_assignments()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;


-- ------------------------------------------------------------------------------------------------------------
-- Functions: the same code as before, with the check made programme-aware (generated from the latest definitions)
-- ------------------------------------------------------------------------------------------------------------
-- public.decide_enrolment
create or replace function public.decide_enrolment(p_enrolment_id uuid, p_approve boolean, p_reason text)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_cap integer; v_taken integer; v_name text;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id for update;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('learning.enrolments.manage', v_e.organisation_id, private.programme_of_enrolment(p_enrolment_id)) then
    raise exception 'Not authorised to decide this enrolment' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot decide your own enrolment' using errcode = '42501';
  end if;
  if v_e.status <> 'requested' then
    raise exception 'Only requested enrolments can be decided' using errcode = '23514';
  end if;
  if not p_approve and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A rejection needs a reason of at least 5 characters' using errcode = '22023';
  end if;
  select capacity, name into v_cap, v_name from public.programmes where id = v_e.programme_id;
  if p_approve and v_cap is not null then
    select count(*) into v_taken from public.enrolments where programme_id = v_e.programme_id and status = 'active';
    if v_taken >= v_cap then
      raise exception 'The programme is full' using errcode = '23514';
    end if;
  end if;
  update public.enrolments
     set status = case when p_approve then 'active'::public.enrolment_status else 'rejected'::public.enrolment_status end,
         decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(p_reason), '')
   where id = p_enrolment_id returning * into v_e;
  perform private.notify(v_e.participant_id, 'enrolment.decided',
    'Your enrolment in ' || v_name || ' was ' || case when p_approve then 'approved' else 'declined' end,
    nullif(btrim(p_reason), ''), '/participant/learning');
  return v_e;
end;
$$;

-- public.record_course_progress
create or replace function public.record_course_progress(p_enrolment_id uuid, p_course_id uuid, p_status public.course_progress_status, p_note text)
returns public.course_progress
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_row public.course_progress;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('learning.enrolments.manage', v_e.organisation_id, private.programme_of_enrolment(p_enrolment_id)) then
    raise exception 'Not authorised to record progress' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot record progress on your own enrolment' using errcode = '42501';
  end if;
  if v_e.status <> 'active' then
    raise exception 'Progress can only be recorded on an active enrolment' using errcode = '23514';
  end if;
  if not exists (select 1 from public.courses c where c.id = p_course_id and c.programme_id = v_e.programme_id and c.status = 'active') then
    raise exception 'That course is not part of the programme' using errcode = '23514';
  end if;
  insert into public.course_progress (enrolment_id, course_id, status, note, recorded_by)
  values (p_enrolment_id, p_course_id, p_status, nullif(btrim(p_note), ''), auth.uid())
  on conflict (enrolment_id, course_id) do update
    set status = excluded.status, note = excluded.note, recorded_by = auth.uid(), recorded_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- public.record_assessment_result
create or replace function public.record_assessment_result(p_assessment_id uuid, p_enrolment_id uuid, p_score numeric, p_notes text)
returns public.assessment_results
language plpgsql security definer set search_path = '' as $$
declare v_a public.assessments; v_e public.enrolments; v_row public.assessment_results;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('assessment.record', v_e.organisation_id, private.programme_of_enrolment(p_enrolment_id)) then
    raise exception 'Not authorised to record results' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot record your own assessment result' using errcode = '42501';
  end if;
  select * into v_a from public.assessments where id = p_assessment_id;
  if v_a.id is null or v_a.status <> 'published' or v_a.programme_id <> v_e.programme_id then
    raise exception 'That assessment is not published for this programme' using errcode = '23514';
  end if;
  if v_e.status <> 'active' then
    raise exception 'Results can only be recorded for an active enrolment' using errcode = '23514';
  end if;
  if p_score is null or p_score < 0 or p_score > v_a.max_score then
    raise exception 'The score must be between 0 and %', v_a.max_score using errcode = '22023';
  end if;
  update public.assessment_results set is_current = false
   where assessment_id = p_assessment_id and enrolment_id = p_enrolment_id and is_current;
  insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id, notes)
  values (p_assessment_id, p_enrolment_id, v_e.participant_id, v_e.organisation_id, p_score,
          case when p_score >= v_a.pass_mark then 'pass'::public.assessment_outcome else 'fail'::public.assessment_outcome end,
          auth.uid(), nullif(btrim(p_notes), ''))
  returning * into v_row;
  perform private.notify(v_e.participant_id, 'assessment.recorded', 'Assessment result recorded: ' || v_a.title, null, '/participant/certification');
  return v_row;
end;
$$;

-- public.record_milestone
create or replace function public.record_milestone(p_milestone_id uuid, p_enrolment_id uuid, p_note text)
returns public.milestone_achievements
language plpgsql security definer set search_path = '' as $$
declare v_m public.programme_milestones; v_e public.enrolments; v_row public.milestone_achievements;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('learning.enrolments.manage', v_e.organisation_id, private.programme_of_enrolment(p_enrolment_id)) then
    raise exception 'Not authorised to record milestones' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot record your own milestone' using errcode = '42501';
  end if;
  select * into v_m from public.programme_milestones where id = p_milestone_id and status = 'active';
  if v_m.id is null or v_m.programme_id <> v_e.programme_id then
    raise exception 'That milestone is not part of the programme' using errcode = '23514';
  end if;
  if v_m.kind <> 'manual' then
    raise exception 'Course and assessment milestones are derived and cannot be recorded by hand' using errcode = '23514';
  end if;
  if v_e.status not in ('active', 'completed') then
    raise exception 'The enrolment is not active' using errcode = '23514';
  end if;
  insert into public.milestone_achievements (milestone_id, enrolment_id, recorded_by, note)
  values (p_milestone_id, p_enrolment_id, auth.uid(), nullif(btrim(p_note), '')) returning * into v_row;
  perform private.notify(v_e.participant_id, 'milestone.reached', 'Milestone reached: ' || v_m.title, null, '/participant/learning');
  return v_row;
end;
$$;

-- public.programme_progress
create or replace function public.programme_progress(p_programme_id uuid)
returns table (
  enrolment_id uuid, programme_id uuid, participant_id uuid,
  courses_total integer, courses_done integer, assessments_total integer, assessments_passed integer,
  milestones_total integer, milestones_reached integer, percent integer
)
language sql stable security definer set search_path = '' as $$
  select p.* from public.enrolments e, lateral private.progress_row(e.id) p
  where e.programme_id = p_programme_id and e.status in ('active', 'completed')
    and (private.has_programme_permission('learning.enrolments.manage', e.organisation_id, p_programme_id)
         or private.has_programme_permission('assessment.record', e.organisation_id, p_programme_id));
$$;

-- public.import_exam_questions
create or replace function public.import_exam_questions(p_assessment_id uuid, p_questions jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_q jsonb; v_o jsonb; v_n integer := 0; v_qid uuid; v_m numeric; v_i integer;
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_assessment(p_assessment_id)) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assessments where id = p_assessment_id) then
    raise exception 'Assessment not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.exam_attempts where assessment_id = p_assessment_id) then
    raise exception 'Questions cannot be replaced after an attempt exists' using errcode = '23514';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 500 then
    raise exception 'Provide between 1 and 500 questions' using errcode = '22023';
  end if;
  -- validate everything before changing anything
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    if char_length(btrim(coalesce(v_q ->> 'prompt', ''))) = 0 then
      raise exception 'Question % has no text', v_n using errcode = '22023';
    end if;
    if jsonb_typeof(v_q -> 'options') <> 'array' or jsonb_array_length(v_q -> 'options') not between 2 and 6 then
      raise exception 'Question % needs between 2 and 6 options', v_n using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(v_q -> 'options') o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
      raise exception 'Question % must have exactly one correct option', v_n using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_q -> 'options') o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
      raise exception 'Question % has an empty option', v_n using errcode = '22023';
    end if;
    v_m := coalesce((v_q ->> 'marks')::numeric, 1);
    if v_m <= 0 or v_m > 100 then
      raise exception 'Question % has invalid marks', v_n using errcode = '22023';
    end if;
  end loop;
  update public.assessment_questions set status = 'inactive' where assessment_id = p_assessment_id and status = 'active';
  v_n := 0;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    insert into public.assessment_questions (assessment_id, sequence, prompt, explanation, marks)
    values (p_assessment_id, v_n, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1))
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
  end loop;
  return v_n;
end;
$$;

-- public.exam_answer_key
create or replace function public.exam_answer_key(p_assessment_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_sequence smallint, option_text text, is_correct boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_assessment(p_assessment_id)) then
    raise exception 'Not authorised to read the answer key' using errcode = '42501';
  end if;
  return query
  select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.sequence, o.option_text, o.is_correct
  from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
  where q.assessment_id = p_assessment_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;

-- public.void_exam_attempt
create or replace function public.void_exam_attempt(p_attempt_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('assessment.record', v_a.organisation_id, private.programme_of_attempt(p_attempt_id)) then
    raise exception 'Not authorised to void attempts' using errcode = '42501';
  end if;
  if v_a.participant_id = auth.uid() then
    raise exception 'You cannot void your own attempt' using errcode = '42501';
  end if;
  if v_a.status = 'voided' then raise exception 'Already voided' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  update public.exam_attempts set status = 'voided', voided_by = auth.uid(), voided_at = now(), void_reason = btrim(p_reason)
   where id = p_attempt_id;
  if v_a.result_id is not null then
    update public.assessment_results set is_current = false where id = v_a.result_id;
  end if;
  perform private.notify(v_a.participant_id, 'assessment.recorded', 'Your exam attempt was voided and can be retaken', btrim(p_reason), '/participant/exams');
end;
$$;

-- public.exam_review
create or replace function public.exam_review(p_attempt_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_id uuid, option_sequence smallint, option_text text, is_correct boolean, chosen boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts t where t.id = p_attempt_id;
  if v_a.id is null or v_a.status <> 'submitted'
     or not (v_a.participant_id = auth.uid() or private.has_programme_permission('assessment.record', v_a.organisation_id, private.programme_of_attempt(p_attempt_id))) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  if exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id) then
    return query
    select q.id, s.position, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct,
           coalesce(x.option_id = o.id, false)
    from public.exam_attempt_questions s
    join public.assessment_questions q on q.id = s.question_id
    join public.assessment_options o on o.question_id = q.id
    left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
    where s.attempt_id = p_attempt_id order by s.position, o.sequence;
  else
    return query
    select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct,
           coalesce(x.option_id = o.id, false)
    from public.assessment_questions q
    join public.assessment_options o on o.question_id = q.id
    left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
    where q.assessment_id = v_a.assessment_id and q.status = 'active'
    order by q.sequence, o.sequence;
  end if;
end;
$$;

-- public.exam_chapter_breakdown
create or replace function public.exam_chapter_breakdown(p_attempt_id uuid)
returns table (chapter_title text, answered integer, correct integer, percent numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.exam_attempts a where a.id = p_attempt_id and a.status = 'submitted'
                 and (a.participant_id = auth.uid() or private.has_programme_permission('assessment.record', a.organisation_id, private.programme_of_attempt(p_attempt_id)))) then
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

-- public.mark_attendance
create or replace function public.mark_attendance(p_booking_id uuid, p_present boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_b public.session_bookings; v_s public.course_sessions;
begin
  select * into v_b from public.session_bookings where id = p_booking_id for update;
  if v_b.id is null then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  select * into v_s from public.course_sessions where id = v_b.session_id;
  if not (private.has_programme_permission('learning.enrolments.manage', v_b.organisation_id, private.programme_of_booking(p_booking_id)) or v_s.facilitator_id = auth.uid()) then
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

-- public.set_faculty_academy
create or replace function public.set_faculty_academy(p_programme_id uuid, p_flag boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('faculty.manage', null, p_programme_id) then
    raise exception 'Not authorised to manage faculty' using errcode = '42501';
  end if;
  update public.programmes set is_faculty_academy = coalesce(p_flag, false) where id = p_programme_id;
  if not found then raise exception 'Programme not found' using errcode = 'P0002'; end if;
end;
$$;

-- public.decide_nomination
create or replace function public.decide_nomination(p_nomination_id uuid, p_accept boolean, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_n public.partner_nominations; v_prog text;
begin
  select * into v_n from public.partner_nominations where id = p_nomination_id for update;
  if v_n.id is null then raise exception 'Nomination not found' using errcode = 'P0002'; end if;
  if not private.has_programme_permission('learning.enrolments.manage', v_n.organisation_id, private.programme_of_nomination(p_nomination_id)) then
    raise exception 'Not authorised to decide nominations' using errcode = '42501';
  end if;
  if v_n.participant_id = auth.uid() then
    raise exception 'You cannot decide your own nomination' using errcode = '42501';
  end if;
  if v_n.status <> 'nominated' then raise exception 'Only open nominations can be decided' using errcode = '23514'; end if;
  if not p_accept and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required to decline' using errcode = '22023';
  end if;
  update public.partner_nominations
     set status = case when p_accept then 'accepted'::public.nomination_status else 'declined'::public.nomination_status end,
         decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(p_reason), '')
   where id = v_n.id;
  select name into v_prog from public.programmes where id = v_n.programme_id;
  if p_accept then
    perform private.notify(v_n.participant_id, 'nomination.accepted', 'You were nominated for ' || v_prog,
      'Request enrolment on the Learning page to take part.', '/participant/learning');
  else
    perform private.notify(v_n.participant_id, 'nomination.declined', 'A nomination for ' || v_prog || ' was not accepted',
      nullif(btrim(p_reason), ''), '/participant/learning');
  end if;
  perform private.notify(v_n.nominated_by, case when p_accept then 'nomination.accepted' else 'nomination.declined' end,
    'Your nomination for ' || v_prog || ' was ' || case when p_accept then 'accepted' else 'declined' end,
    nullif(btrim(p_reason), ''), '/partner');
end;
$$;

-- public.set_progress_policy
create or replace function public.set_progress_policy(p_programme_id uuid, p_courses integer, p_assessments integer, p_milestones integer)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('learning.manage', null, p_programme_id) then
    raise exception 'Not authorised to manage programmes' using errcode = '42501';
  end if;
  if p_courses is null or p_assessments is null or p_milestones is null
     or p_courses not between 0 and 100 or p_assessments not between 0 and 100 or p_milestones not between 0 and 100
     or p_courses + p_assessments + p_milestones <> 100 then
    raise exception 'Weights must be whole numbers from 0 to 100 that add up to 100' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme_id) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  insert into public.progress_policies (programme_id, w_courses, w_assessments, w_milestones)
  values (p_programme_id, p_courses, p_assessments, p_milestones)
  on conflict (programme_id) do update set w_courses = excluded.w_courses, w_assessments = excluded.w_assessments, w_milestones = excluded.w_milestones;
end;
$$;

-- public.clear_progress_policy
create or replace function public.clear_progress_policy(p_programme_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('learning.manage', null, p_programme_id) then
    raise exception 'Not authorised to manage programmes' using errcode = '42501';
  end if;
  delete from public.progress_policies where programme_id = p_programme_id;
end;
$$;

-- public.programme_exceptions
create or replace function public.programme_exceptions(p_programme_id uuid)
returns table (enrolment_id uuid, participant_id uuid, last_activity timestamptz, days_quiet integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.participant_id, private.last_progress_activity(e.id),
         (current_date - (private.last_progress_activity(e.id))::date)::integer
  from public.enrolments e
  where e.programme_id = p_programme_id and e.status = 'active'
    and private.has_programme_permission('learning.enrolments.manage', e.organisation_id, p_programme_id)
    and private.last_progress_activity(e.id) < now() - interval '14 days'
  order by 3;
$$;

-- public.programme_trend
create or replace function public.programme_trend(p_programme_id uuid)
returns table (taken_on date, learners integer, average_percent numeric)
language sql stable security definer set search_path = '' as $$
  select s.taken_on, count(*)::integer, round(avg(s.percent), 1)
  from public.progress_snapshots s
  where s.programme_id = p_programme_id and private.has_programme_permission('learning.enrolments.manage', s.organisation_id, p_programme_id)
  group by s.taken_on order by s.taken_on;
$$;

-- public.programme_progress_history
create or replace function public.programme_progress_history(p_programme_id uuid)
returns table (participant_id uuid, taken_on date, percent smallint)
language sql stable security definer set search_path = '' as $$
  select s.participant_id, s.taken_on, s.percent
    from public.progress_snapshots s
   where s.programme_id = p_programme_id
     and coalesce(private.has_programme_permission('learning.enrolments.manage', s.organisation_id, p_programme_id), false)
   order by s.participant_id, s.taken_on;
$$;

-- public.create_exam_chapter
create or replace function public.create_exam_chapter(p_programme_id uuid, p_title text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_seq integer;
begin
  if not private.has_programme_permission('assessment.manage', null, p_programme_id) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme_id) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) = 0 then
    raise exception 'A chapter name is required' using errcode = '22023';
  end if;
  select coalesce(max(sequence), 0) + 1 into v_seq from public.exam_chapters where programme_id = p_programme_id;
  insert into public.exam_chapters (programme_id, title, sequence) values (p_programme_id, btrim(p_title), v_seq) returning id into v_id;
  return v_id;
end;
$$;

-- public.set_final_exam_settings
create or replace function public.set_final_exam_settings(p_programme_id uuid, p_draw_count integer, p_duration_minutes integer, p_pass_percent numeric)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, p_programme_id) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if p_draw_count is null or p_draw_count not between 1 and 500 then
    raise exception 'Questions per exam must be between 1 and 500' using errcode = '22023';
  end if;
  if p_pass_percent is null or p_pass_percent not between 0 and 100 then
    raise exception 'Pass percentage must be between 0 and 100' using errcode = '22023';
  end if;
  if p_duration_minutes is not null and p_duration_minutes not between 1 and 600 then
    raise exception 'Duration must be between 1 and 600 minutes' using errcode = '22023';
  end if;
  perform private.ensure_final_exam(p_programme_id);
  update public.assessments
     set draw_count = p_draw_count, pass_mark = p_pass_percent, max_score = 100,
         duration_minutes = p_duration_minutes, status = 'published'
   where programme_id = p_programme_id and draw_count is not null;
end;
$$;

-- public.set_exam_attempt_rules
create or replace function public.set_exam_attempt_rules(p_programme_id uuid, p_max_attempts integer, p_gap_days integer)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_programme_permission('assessment.manage', null, p_programme_id), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if p_max_attempts is null or p_max_attempts not between 1 and 20 then
    raise exception 'Attempts allowed must be between 1 and 20' using errcode = '22023';
  end if;
  if p_gap_days is null or p_gap_days not between 0 and 365 then
    raise exception 'Days between attempts must be between 0 and 365' using errcode = '22023';
  end if;
  update public.assessments
     set max_attempts = p_max_attempts, attempt_gap_days = p_gap_days
   where programme_id = p_programme_id and draw_count is not null;
  if not found then
    raise exception 'This programme has no final exam yet' using errcode = 'P0002';
  end if;
end;
$$;

-- public.bank_level_counts
create or replace function public.bank_level_counts(p_programme uuid)
returns table (chapter_id uuid, level text, n integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, p_programme) then
    raise exception 'Not authorised to read the question bank' using errcode = '42501';
  end if;
  return query
  select q.chapter_id, q.level::text, count(*)::integer
  from public.assessment_questions q join public.exam_chapters c on c.id = q.chapter_id
  where c.programme_id = p_programme and q.status = 'active'
  group by q.chapter_id, q.level;
end;
$$;

-- public.retire_exam_chapter
create or replace function public.retire_exam_chapter(p_chapter_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  update public.exam_chapters set status = 'inactive' where id = p_chapter_id;
  if not found then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
end;
$$;

-- public.import_chapter_questions
create or replace function public.import_chapter_questions(p_chapter_id uuid, p_questions jsonb)
returns table (added integer, skipped integer, updated integer)
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_q jsonb; v_o jsonb; v_n integer := 0; v_add integer := 0; v_skip integer := 0; v_upd integer := 0; v_lvl text; v_qid uuid; v_m numeric; v_i integer; v_seq integer;
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.exam_chapters where id = p_chapter_id and status = 'active') then
    raise exception 'Chapter not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 1000 then
    raise exception 'Provide between 1 and 1000 questions' using errcode = '22023';
  end if;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    if char_length(btrim(coalesce(v_q ->> 'prompt', ''))) = 0 then
      raise exception 'Question % has no text', v_n using errcode = '22023';
    end if;
    if jsonb_typeof(v_q -> 'options') <> 'array' or jsonb_array_length(v_q -> 'options') not between 2 and 6 then
      raise exception 'Question % needs between 2 and 6 options', v_n using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(v_q -> 'options') o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
      raise exception 'Question % must have exactly one correct option', v_n using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_q -> 'options') o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
      raise exception 'Question % has an empty option', v_n using errcode = '22023';
    end if;
    v_lvl := lower(btrim(coalesce(v_q ->> 'level', '')));
    if v_lvl not in ('', 'basic', 'intermediate', 'hard') then
      raise exception 'Question % has level "%": use Basic, Intermediate or Hard', v_n, v_q ->> 'level' using errcode = '22023';
    end if;
    v_m := coalesce((v_q ->> 'marks')::numeric, 1);
    if v_m <= 0 or v_m > 100 then
      raise exception 'Question % has invalid marks', v_n using errcode = '22023';
    end if;
  end loop;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id;
  select coalesce(max(sequence), 0) into v_seq from public.assessment_questions where chapter_id = p_chapter_id;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_lvl := lower(btrim(coalesce(v_q ->> 'level', '')));
    if exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
               and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'))) then
      -- already in the chapter: it is not added again, but a level given in the file is applied to it
      if v_lvl <> '' and exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
                                 and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt')) and x.level::text <> v_lvl) then
        update public.assessment_questions x set level = v_lvl::public.question_level
         where x.chapter_id = p_chapter_id and x.status = 'active' and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'));
        v_upd := v_upd + 1;
      else
        v_skip := v_skip + 1;
      end if;
      continue;
    end if;
    v_seq := v_seq + 1;
    insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks, level)
    values (p_chapter_id, v_seq, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1),
            coalesce(nullif(v_lvl, ''), 'intermediate')::public.question_level)
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
    v_add := v_add + 1;
  end loop;
  if v_add > 0 then perform private.ensure_final_exam(v_prog); end if;
  return query select v_add, v_skip, v_upd;
end;
$$;

-- public.bank_answer_key
create or replace function public.bank_answer_key(p_chapter_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_sequence smallint, option_text text, is_correct boolean, level text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)) then
    raise exception 'Not authorised to read the answer key' using errcode = '42501';
  end if;
  return query
  select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.sequence, o.option_text, o.is_correct, q.level::text
  from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
  where q.chapter_id = p_chapter_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;

-- public.set_chapter_material
create or replace function public.set_chapter_material(p_chapter_id uuid, p_path text, p_name text, p_size integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid;
begin
  if not coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id and status = 'active';
  if v_prog is null then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
  if p_path is null or left(p_path, char_length(v_prog::text) + char_length(p_chapter_id::text) + 2) <> v_prog::text || '/' || p_chapter_id::text || '/' then
    raise exception 'The file is not stored under this chapter' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then
    raise exception 'A file name is required' using errcode = '22023';
  end if;
  if p_size is null or p_size not between 1 and 26214400 then
    raise exception 'The file must be between 1 byte and 25 MB' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'course-materials' and o.name = p_path) then
    raise exception 'The file has not been uploaded' using errcode = 'P0002';
  end if;
  update public.exam_chapters
     set material_path = p_path, material_name = btrim(p_name), material_size = p_size, material_updated_at = now()
   where id = p_chapter_id;
end;
$$;

-- public.rename_exam_chapter
create or replace function public.rename_exam_chapter(p_chapter_id uuid, p_title text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    raise exception 'A chapter name is required' using errcode = '22023';
  end if;
  update public.exam_chapters set title = btrim(p_title) where id = p_chapter_id and status = 'active';
  if not found then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
end;
$$;

-- public.assign_remedial_plan
create or replace function public.assign_remedial_plan(p_org uuid, p_participant uuid, p_chapter uuid, p_note text, p_due_on date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_title text;
begin
  if not private.has_programme_permission('learning.enrolments.manage', p_org, private.programme_of_chapter(p_chapter)) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_participant = auth.uid() then raise exception 'You cannot assign a plan to yourself' using errcode = '42501'; end if;
  if not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant and m.organisation_id = p_org and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  select title into v_title from public.exam_chapters where id = p_chapter and status = 'active';
  if v_title is null then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
  if p_due_on is not null and p_due_on < current_date then raise exception 'The due date is in the past' using errcode = '23514'; end if;
  insert into public.remedial_plans (organisation_id, participant_id, chapter_id, note, due_on, assigned_by)
  values (p_org, p_participant, p_chapter, nullif(btrim(p_note), ''), p_due_on, auth.uid()) returning id into v_id;
  perform private.notify(p_participant, 'learning.remedial', 'Practice assigned: ' || v_title, null, '/participant/learning-plan');
  return v_id;
end;
$$;

-- public.withdraw_remedial_plan
create or replace function public.withdraw_remedial_plan(p_plan_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.remedial_plans;
begin
  select * into v_p from public.remedial_plans where id = p_plan_id for update;
  if v_p.id is null or not private.has_programme_permission('learning.enrolments.manage', v_p.organisation_id, private.programme_of_plan(p_plan_id)) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_p.status <> 'assigned' then raise exception 'Only an open plan can be withdrawn' using errcode = '23514'; end if;
  update public.remedial_plans set status = 'withdrawn', closed_at = now() where id = p_plan_id;
end;
$$;

-- public.retire_bank_question
create or replace function public.retire_bank_question(p_question_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('assessment.manage', null, private.programme_of_question(p_question_id)) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  update public.assessment_questions set status = 'inactive' where id = p_question_id and chapter_id is not null;
  if not found then raise exception 'Bank question not found' using errcode = 'P0002'; end if;
end;
$$;

-- public.replace_bank_question
create or replace function public.replace_bank_question(
  p_question_id uuid, p_prompt text, p_explanation text, p_marks numeric, p_options jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_chapter uuid; v_seq integer; v_qid uuid; v_o jsonb; v_i integer := 0;
begin
  if not coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_question(p_question_id)), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  select chapter_id into v_chapter from public.assessment_questions
   where id = p_question_id and chapter_id is not null and status = 'active';
  if v_chapter is null then raise exception 'Bank question not found' using errcode = 'P0002'; end if;
  if char_length(btrim(coalesce(p_prompt, ''))) = 0 then
    raise exception 'The question needs text' using errcode = '22023';
  end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) not between 2 and 6 then
    raise exception 'A question needs between 2 and 6 options' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_options) o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
    raise exception 'A question must have exactly one correct option' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_options) o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
    raise exception 'An option is empty' using errcode = '22023';
  end if;
  if p_marks is null or p_marks <= 0 or p_marks > 100 then
    raise exception 'Marks must be between 0 and 100' using errcode = '22023';
  end if;
  if exists (select 1 from public.assessment_questions x
              where x.chapter_id = v_chapter and x.status = 'active' and x.id <> p_question_id
                and lower(btrim(x.prompt)) = lower(btrim(p_prompt))) then
    raise exception 'Another question in this chapter has the same text' using errcode = '23505';
  end if;
  update public.assessment_questions set status = 'inactive' where id = p_question_id;
  select coalesce(max(sequence), 0) + 1 into v_seq from public.assessment_questions where chapter_id = v_chapter;
  insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks)
  values (v_chapter, v_seq, btrim(p_prompt), nullif(btrim(coalesce(p_explanation, '')), ''), p_marks)
  returning id into v_qid;
  for v_o in select value from jsonb_array_elements(p_options) loop
    v_i := v_i + 1;
    insert into public.assessment_options (question_id, sequence, option_text, is_correct)
    values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
  end loop;
  return v_qid;
end;
$$;

-- public.send_session_reminders
create or replace function public.send_session_reminders(p_session_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_s public.course_sessions; v_title text; v_n integer := 0; v_b record; v_allowed boolean;
begin
  select * into v_s from public.course_sessions where id = p_session_id for update;
  if v_s.id is null then raise exception 'Session not found' using errcode = 'P0002'; end if;
  select title into v_title from public.courses where id = v_s.course_id;
  v_allowed := coalesce(v_s.facilitator_id = auth.uid(), false) or exists (
    select 1 from public.session_bookings b where b.session_id = v_s.id and private.has_programme_permission('learning.enrolments.manage', b.organisation_id, private.programme_of_session(p_session_id)));
  if not v_allowed and not private.has_programme_permission('learning.enrolments.manage', null, private.programme_of_session(p_session_id)) then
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

-- public.allocate_faculty
create or replace function public.allocate_faculty(p_course_id uuid, p_faculty_id uuid, p_role text)
returns public.faculty_allocations
language plpgsql security definer set search_path = '' as $$
declare v_row public.faculty_allocations;
begin
  if not private.has_programme_permission('faculty.manage', null, private.programme_of_course(p_course_id)) then
    raise exception 'Not authorised to allocate faculty' using errcode = '42501';
  end if;
  if not exists (select 1 from public.faculty_profiles where user_id = p_faculty_id and status = 'active') then
    raise exception 'Only active faculty can be allocated' using errcode = '23514';
  end if;
  if not exists (select 1 from public.courses where id = p_course_id and status = 'active') then
    raise exception 'Course not found' using errcode = 'P0002';
  end if;
  insert into public.faculty_allocations (course_id, faculty_id, role) values (p_course_id, p_faculty_id, coalesce(p_role, 'lead'))
  returning * into v_row;
  perform private.notify(p_faculty_id, 'faculty.allocated', 'You have been allocated to a course', null, '/participant/faculty');
  return v_row;
end;
$$;

-- public.end_allocation
create or replace function public.end_allocation(p_allocation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_programme_permission('faculty.manage', null, private.programme_of_allocation(p_allocation_id)) then
    raise exception 'Not authorised to allocate faculty' using errcode = '42501';
  end if;
  update public.faculty_allocations set status = 'inactive' where id = p_allocation_id and status = 'active';
  if not found then raise exception 'Allocation not found' using errcode = 'P0002'; end if;
end;
$$;

-- ------------------------------------------------------------------------------------------------------------
-- Row policies: a Programme Administrator reaches only the rows of assigned programmes. Other roles are unchanged.
-- ------------------------------------------------------------------------------------------------------------
create or replace function private.can_read_course_material(p_object_name text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_material_path(p_object_name)), false)
      or exists (
        select 1
        from public.exam_chapters c
        join public.enrolments e on e.programme_id = c.programme_id
        where c.material_path = p_object_name
          and c.status = 'active'
          and e.participant_id = (select auth.uid())
          and e.status in ('active', 'completed')
      );
$$;

drop policy stdp_course_materials_insert on storage.objects;
create policy stdp_course_materials_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'course-materials'
              and coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_material_path(name)), false));

drop policy programmes_update on public.programmes;
create policy programmes_update on public.programmes for update to authenticated
  using (private.has_programme_permission('learning.manage', null, id))
  with check (private.has_programme_permission('learning.manage', null, id));

drop policy courses_insert on public.courses;
create policy courses_insert on public.courses for insert to authenticated
  with check (private.has_programme_permission('learning.manage', null, programme_id));
drop policy courses_update on public.courses;
create policy courses_update on public.courses for update to authenticated
  using (private.has_programme_permission('learning.manage', null, programme_id))
  with check (private.has_programme_permission('learning.manage', null, programme_id));

drop policy course_sessions_insert on public.course_sessions;
create policy course_sessions_insert on public.course_sessions for insert to authenticated
  with check (private.has_programme_permission('learning.manage', null, private.programme_of_course(course_id)));
drop policy course_sessions_update on public.course_sessions;
create policy course_sessions_update on public.course_sessions for update to authenticated
  using (private.has_programme_permission('learning.manage', null, private.programme_of_course(course_id)))
  with check (private.has_programme_permission('learning.manage', null, private.programme_of_course(course_id)));

drop policy assessments_insert on public.assessments;
create policy assessments_insert on public.assessments for insert to authenticated
  with check (private.has_programme_permission('assessment.manage', null, programme_id));
drop policy assessments_update on public.assessments;
create policy assessments_update on public.assessments for update to authenticated
  using (private.has_programme_permission('assessment.manage', null, programme_id))
  with check (private.has_programme_permission('assessment.manage', null, programme_id));
drop policy assessments_select on public.assessments;
create policy assessments_select on public.assessments for select to authenticated
  using (((status = 'published'::public.assessment_status) and exists (select 1 from public.programmes p where p.id = assessments.programme_id))
         or private.has_programme_permission('assessment.manage', null, programme_id)
         or private.has_programme_permission('assessment.record', null, programme_id));

drop policy assessment_questions_select on public.assessment_questions;
create policy assessment_questions_select on public.assessment_questions for select to authenticated
  using (private.has_programme_permission('assessment.manage', null,
           coalesce(private.programme_of_assessment(assessment_id), private.programme_of_chapter(chapter_id)))
         or ((status = 'active'::public.record_status) and exists (
              select 1 from public.exam_attempts a
               where a.assessment_id = assessment_questions.assessment_id and a.participant_id = (select auth.uid())
                 and a.status = 'in_progress'::public.exam_attempt_status)));

drop policy assessment_results_select on public.assessment_results;
create policy assessment_results_select on public.assessment_results for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_programme_permission('assessment.record', organisation_id, private.programme_of_enrolment(enrolment_id))
         or private.has_permission('certification.manage', organisation_id));

drop policy enrolments_select on public.enrolments;
create policy enrolments_select on public.enrolments for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_programme_permission('learning.enrolments.manage', organisation_id, programme_id)
         or private.has_programme_permission('assessment.record', organisation_id, programme_id)
         or private.has_permission('certification.manage', organisation_id));

drop policy exam_attempts_select on public.exam_attempts;
create policy exam_attempts_select on public.exam_attempts for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_programme_permission('assessment.record', organisation_id, private.programme_of_assessment(assessment_id)));

drop policy exam_chapters_select on public.exam_chapters;
create policy exam_chapters_select on public.exam_chapters for select to authenticated
  using (private.has_programme_permission('assessment.manage', null, programme_id));

drop policy faculty_allocations_select on public.faculty_allocations;
create policy faculty_allocations_select on public.faculty_allocations for select to authenticated
  using (faculty_id = (select auth.uid()) or private.has_programme_permission('faculty.manage', null, private.programme_of_course(course_id)));

-- Pathways and their steps span several programmes: only an unrestricted right may change them.
drop policy learning_pathways_insert on public.learning_pathways;
create policy learning_pathways_insert on public.learning_pathways for insert to authenticated
  with check (private.has_unscoped_permission('learning.manage', null));
drop policy learning_pathways_update on public.learning_pathways;
create policy learning_pathways_update on public.learning_pathways for update to authenticated
  using (private.has_unscoped_permission('learning.manage', null)) with check (private.has_unscoped_permission('learning.manage', null));
drop policy pathway_steps_insert on public.pathway_steps;
create policy pathway_steps_insert on public.pathway_steps for insert to authenticated
  with check (private.has_unscoped_permission('learning.manage', null));
drop policy pathway_steps_update on public.pathway_steps;
create policy pathway_steps_update on public.pathway_steps for update to authenticated
  using (private.has_unscoped_permission('learning.manage', null)) with check (private.has_unscoped_permission('learning.manage', null));

drop policy programme_milestones_insert on public.programme_milestones;
create policy programme_milestones_insert on public.programme_milestones for insert to authenticated
  with check (private.has_programme_permission('learning.manage', null, programme_id));
drop policy programme_milestones_update on public.programme_milestones;
create policy programme_milestones_update on public.programme_milestones for update to authenticated
  using (private.has_programme_permission('learning.manage', null, programme_id))
  with check (private.has_programme_permission('learning.manage', null, programme_id));
drop policy programme_skills_insert on public.programme_skills;
create policy programme_skills_insert on public.programme_skills for insert to authenticated
  with check (private.has_programme_permission('learning.manage', null, programme_id));
drop policy programme_skills_update on public.programme_skills;
create policy programme_skills_update on public.programme_skills for update to authenticated
  using (private.has_programme_permission('learning.manage', null, programme_id))
  with check (private.has_programme_permission('learning.manage', null, programme_id));

drop policy partner_nominations_select on public.partner_nominations;
create policy partner_nominations_select on public.partner_nominations for select to authenticated
  using (participant_id = (select auth.uid())
         or private.has_programme_permission('learning.enrolments.manage', organisation_id, programme_id)
         or exists (select 1 from public.partnerships p where p.id = partner_nominations.partnership_id
                      and private.has_permission('partner.workspace.access', p.organisation_id)));

drop policy progress_snapshots_select on public.progress_snapshots;
create policy progress_snapshots_select on public.progress_snapshots for select to authenticated
  using (participant_id = (select auth.uid()) or private.has_programme_permission('learning.enrolments.manage', organisation_id, programme_id));

drop policy remedial_plans_select on public.remedial_plans;
create policy remedial_plans_select on public.remedial_plans for select to authenticated
  using (participant_id = (select auth.uid())
         or private.has_programme_permission('learning.enrolments.manage', organisation_id, private.programme_of_chapter(chapter_id)));

drop policy session_bookings_select on public.session_bookings;
create policy session_bookings_select on public.session_bookings for select to authenticated
  using (participant_id = (select auth.uid())
         or private.has_programme_permission('learning.enrolments.manage', organisation_id, private.programme_of_session(session_id))
         or exists (select 1 from public.course_sessions s where s.id = session_bookings.session_id and s.facilitator_id = (select auth.uid())));

drop policy session_waitlist_select on public.session_waitlist;
create policy session_waitlist_select on public.session_waitlist for select to authenticated
  using (participant_id = (select auth.uid())
         or private.has_programme_permission('learning.enrolments.manage', organisation_id, private.programme_of_session(session_id)));
