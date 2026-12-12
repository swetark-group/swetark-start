-- =============================================================================
-- STDP Migration 0017 — Progress and milestone tracking (M10), Phase 08
-- PROPOSED DESIGN PD-10.x (Project Authority instruction of 12 Dec 2026).
--   PD-10.1 a programme defines milestones: reaching a course, passing an assessment, or a manual milestone
--   PD-10.2 course and assessment milestones are DERIVED from recorded progress and results (never typed in);
--           manual milestones are recorded by an administrator and are never for themselves
--   PD-10.3 progress is a count of what is recorded - courses done, assessments passed, milestones reached;
--           nothing is estimated or invented
-- =============================================================================
create type public.milestone_kind as enum ('course', 'assessment', 'manual');

create table public.programme_milestones (
  id            uuid primary key default gen_random_uuid(),
  programme_id  uuid not null references public.programmes (id) on delete restrict,
  title         text not null check (char_length(btrim(title)) between 2 and 200),
  kind          public.milestone_kind not null,
  course_id     uuid references public.courses (id) on delete restrict,
  assessment_id uuid references public.assessments (id) on delete restrict,
  sequence      smallint not null default 1 check (sequence >= 1),
  status        public.record_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  updated_by    uuid references auth.users (id) on delete set null,
  check ((kind = 'course' and course_id is not null and assessment_id is null)
      or (kind = 'assessment' and assessment_id is not null and course_id is null)
      or (kind = 'manual' and course_id is null and assessment_id is null))
);
create index programme_milestones_programme_idx on public.programme_milestones (programme_id, sequence);
create index programme_milestones_course_idx on public.programme_milestones (course_id);
create index programme_milestones_assessment_idx on public.programme_milestones (assessment_id);
create index programme_milestones_created_by_idx on public.programme_milestones (created_by);
create index programme_milestones_updated_by_idx on public.programme_milestones (updated_by);

create table public.milestone_achievements (
  id           uuid primary key default gen_random_uuid(),
  milestone_id uuid not null references public.programme_milestones (id) on delete restrict,
  enrolment_id uuid not null references public.enrolments (id) on delete restrict,
  recorded_by  uuid not null references auth.users (id) on delete restrict,
  recorded_at  timestamptz not null default now(),
  note         text check (note is null or char_length(note) <= 500),
  unique (milestone_id, enrolment_id)
);
create index milestone_achievements_enrolment_idx on public.milestone_achievements (enrolment_id);
create index milestone_achievements_recorded_by_idx on public.milestone_achievements (recorded_by);

create trigger programme_milestones_metadata before insert or update on public.programme_milestones for each row execute function private.set_record_metadata();
create trigger programme_milestones_audit after insert or update or delete on public.programme_milestones for each row execute function private.audit_row_change();
create trigger milestone_achievements_audit after insert or update or delete on public.milestone_achievements for each row execute function private.audit_row_change();

create or replace function private.enforce_milestone_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.kind = 'course' and not exists (select 1 from public.courses c where c.id = new.course_id and c.programme_id = new.programme_id) then
    raise exception 'The course must belong to the programme' using errcode = '23514';
  end if;
  if new.kind = 'assessment' and not exists (select 1 from public.assessments a where a.id = new.assessment_id and a.programme_id = new.programme_id) then
    raise exception 'The assessment must belong to the programme' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger programme_milestones_refs before insert or update on public.programme_milestones
  for each row execute function private.enforce_milestone_refs();

revoke all on public.programme_milestones, public.milestone_achievements from anon, authenticated;
grant select on public.programme_milestones, public.milestone_achievements to authenticated;
alter table public.programme_milestones enable row level security;
alter table public.milestone_achievements enable row level security;
create policy programme_milestones_select on public.programme_milestones for select to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy programme_milestones_insert on public.programme_milestones for insert to authenticated
  with check (private.has_permission('learning.manage', null));
create policy programme_milestones_update on public.programme_milestones for update to authenticated
  using (private.has_permission('learning.manage', null)) with check (private.has_permission('learning.manage', null));
grant insert (programme_id, title, kind, course_id, assessment_id, sequence) on public.programme_milestones to authenticated;
grant update (title, sequence, status) on public.programme_milestones to authenticated;
create policy milestone_achievements_select on public.milestone_achievements for select to authenticated
  using (exists (select 1 from public.enrolments e where e.id = enrolment_id));

create or replace function public.record_milestone(p_milestone_id uuid, p_enrolment_id uuid, p_note text)
returns public.milestone_achievements
language plpgsql security definer set search_path = '' as $$
declare v_m public.programme_milestones; v_e public.enrolments; v_row public.milestone_achievements;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('learning.enrolments.manage', v_e.organisation_id) then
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

-- Counts of what is recorded for one enrolment (no authority check: callers filter)
create or replace function private.progress_row(p_enrolment_id uuid)
returns table (
  enrolment_id uuid, programme_id uuid, participant_id uuid,
  courses_total integer, courses_done integer, assessments_total integer, assessments_passed integer,
  milestones_total integer, milestones_reached integer, percent integer
)
language sql stable security definer set search_path = '' as $$
  with e as (select * from public.enrolments where id = p_enrolment_id),
  c as (
    select count(*)::integer as total,
           count(*) filter (where exists (select 1 from public.course_progress cp where cp.enrolment_id = p_enrolment_id and cp.course_id = x.id and cp.status = 'completed'))::integer as done
    from public.courses x, e where x.programme_id = e.programme_id and x.status = 'active'
  ), a as (
    select count(*)::integer as total,
           count(*) filter (where exists (select 1 from public.assessment_results r where r.enrolment_id = p_enrolment_id and r.assessment_id = x.id and r.is_current and r.outcome = 'pass'))::integer as passed
    from public.assessments x, e where x.programme_id = e.programme_id and x.status = 'published'
  ), m as (
    select count(*)::integer as total,
           count(*) filter (where
             (x.kind = 'course' and exists (select 1 from public.course_progress cp where cp.enrolment_id = p_enrolment_id and cp.course_id = x.course_id and cp.status = 'completed'))
          or (x.kind = 'assessment' and exists (select 1 from public.assessment_results r where r.enrolment_id = p_enrolment_id and r.assessment_id = x.assessment_id and r.is_current and r.outcome = 'pass'))
          or (x.kind = 'manual' and exists (select 1 from public.milestone_achievements ma where ma.enrolment_id = p_enrolment_id and ma.milestone_id = x.id))
           )::integer as reached
    from public.programme_milestones x, e where x.programme_id = e.programme_id and x.status = 'active'
  )
  select e.id, e.programme_id, e.participant_id, c.total, c.done, a.total, a.passed, m.total, m.reached,
         case when c.total + a.total = 0 then 0 else round(100.0 * (c.done + a.passed) / (c.total + a.total))::integer end
  from e, c, a, m;
$$;
revoke execute on function private.progress_row(uuid) from public, anon, authenticated;

create or replace function public.my_progress()
returns table (
  enrolment_id uuid, programme_id uuid, participant_id uuid,
  courses_total integer, courses_done integer, assessments_total integer, assessments_passed integer,
  milestones_total integer, milestones_reached integer, percent integer
)
language sql stable security definer set search_path = '' as $$
  select p.* from public.enrolments e, lateral private.progress_row(e.id) p
  where e.participant_id = auth.uid() and e.status in ('active', 'completed');
$$;

create or replace function public.programme_progress(p_programme_id uuid)
returns table (
  enrolment_id uuid, programme_id uuid, participant_id uuid,
  courses_total integer, courses_done integer, assessments_total integer, assessments_passed integer,
  milestones_total integer, milestones_reached integer, percent integer
)
language sql stable security definer set search_path = '' as $$
  select p.* from public.enrolments e, lateral private.progress_row(e.id) p
  where e.programme_id = p_programme_id and e.status in ('active', 'completed')
    and (private.has_permission('learning.enrolments.manage', e.organisation_id)
         or private.has_permission('assessment.record', e.organisation_id));
$$;

do $$
declare f text;
begin
  foreach f in array array['public.record_milestone(uuid, uuid, text)', 'public.my_progress()', 'public.programme_progress(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
