-- Phase 87 — Progress updates by itself from the chapter PDFs a participant opens (proposed design PD-10.7).
-- Decided by the Project Authority on 26 Dec 2026:
--   * A chapter counts as done once its PDF has been opened.
--   * Passing the final exam shows 100%.
-- A programme with no chapter PDF keeps the earlier calculation. Opens are recorded from now on; earlier ones were never stored.
-- Nothing is removed: course_progress, milestones and policies keep their records.

create table public.chapter_opens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete restrict,
  -- Only delete_programme removes chapters; what was opened goes with them.
  chapter_id uuid not null references public.exam_chapters (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (user_id, chapter_id)
);
create index chapter_opens_chapter_idx on public.chapter_opens (chapter_id);
create index chapter_opens_created_by_idx on public.chapter_opens (created_by);
create index chapter_opens_updated_by_idx on public.chapter_opens (updated_by);
alter table public.chapter_opens enable row level security;
revoke all on public.chapter_opens from anon, authenticated;
create trigger chapter_opens_metadata before insert or update on public.chapter_opens
  for each row execute function private.set_record_metadata();

-- The participant opened a chapter PDF. Only for a chapter of a course they are enrolled in.
create or replace function public.record_chapter_opened(p_chapter_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.exam_chapters c
      join public.enrolments e on e.programme_id = c.programme_id
     where c.id = p_chapter_id and c.status = 'active' and c.material_path is not null
       and e.participant_id = auth.uid() and e.status in ('active', 'completed')
  ) then
    raise exception 'That chapter is not part of your courses' using errcode = '42501';
  end if;
  insert into public.chapter_opens (user_id, chapter_id) values (auth.uid(), p_chapter_id)
  on conflict (user_id, chapter_id) do nothing;
end;
$$;

-- Chapter PDFs of one enrolment's programme: how many there are, how many were opened, and whether the final exam is passed.
create or replace function private.study_row(p_enrolment_id uuid)
returns table (chapters_total integer, chapters_opened integer, passed boolean)
language sql stable security definer set search_path = '' as $$
  select
    count(c.id)::integer,
    count(o.id)::integer,
    e.status = 'completed'
      or exists (select 1 from public.certificates k where k.enrolment_id = e.id and k.status = 'issued')
      or exists (select 1 from public.assessment_results r join public.assessments a on a.id = r.assessment_id
                  where r.enrolment_id = e.id and r.is_current and r.outcome = 'pass' and a.draw_count is not null)
  from public.enrolments e
  left join public.exam_chapters c on c.programme_id = e.programme_id and c.status = 'active' and c.material_path is not null
  left join public.chapter_opens o on o.chapter_id = c.id and o.user_id = e.participant_id
  where e.id = p_enrolment_id
  group by e.id;
$$;
revoke execute on function private.study_row(uuid) from public, anon, authenticated;

-- The one progress percentage used everywhere: the final exam, else chapter PDFs opened, else the earlier calculation.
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
  ), w as (
    select pp.w_courses::numeric as wc, pp.w_assessments::numeric as wa, pp.w_milestones::numeric as wm
    from public.progress_policies pp, e where pp.programme_id = e.programme_id
  ), s as (
    select * from private.study_row(p_enrolment_id)
  )
  select e.id, e.programme_id, e.participant_id, c.total, c.done, a.total, a.passed, m.total, m.reached,
         case
           when s.passed then 100
           -- Rounded down, so 100% means every chapter has been opened.
           when s.chapters_total > 0 then (100 * s.chapters_opened) / s.chapters_total
           when exists (select 1 from w) then (
             select case when t.den = 0 then 0 else round(100 * t.num / t.den)::integer end
             from (
               select
                 (case when c.total > 0 then w.wc * c.done / c.total else 0 end
                + case when a.total > 0 then w.wa * a.passed / a.total else 0 end
                + case when m.total > 0 then w.wm * m.reached / m.total else 0 end) as num,
                 (case when c.total > 0 then w.wc else 0 end
                + case when a.total > 0 then w.wa else 0 end
                + case when m.total > 0 then w.wm else 0 end) as den
               from w
             ) t)
           when c.total + a.total = 0 then 0
           else round(100.0 * (c.done + a.passed) / (c.total + a.total))::integer
         end
  from e, c, a, m, s;
$$;
revoke execute on function private.progress_row(uuid) from public, anon, authenticated;

-- Chapter counts and progress for everyone enrolled in one programme (the programme's Participants tab).
create or replace function public.programme_study_progress(p_programme_id uuid)
returns table (enrolment_id uuid, chapters_total integer, chapters_opened integer, passed boolean, percent integer)
language sql stable security definer set search_path = '' as $$
  select e.id, s.chapters_total, s.chapters_opened, s.passed, p.percent
    from public.enrolments e
    cross join lateral private.study_row(e.id) s
    cross join lateral private.progress_row(e.id) p
   where e.programme_id = p_programme_id and e.status in ('active', 'completed')
     and coalesce(private.current_account_active(), false)
     and (private.has_programme_permission('learning.enrolments.manage', e.organisation_id, p_programme_id)
          or private.has_programme_permission('assessment.record', e.organisation_id, p_programme_id));
$$;

-- The same for the signed-in participant's own enrolments.
create or replace function public.my_study_progress()
returns table (enrolment_id uuid, chapters_total integer, chapters_opened integer, passed boolean, percent integer)
language sql stable security definer set search_path = '' as $$
  select e.id, s.chapters_total, s.chapters_opened, s.passed, p.percent
    from public.enrolments e
    cross join lateral private.study_row(e.id) s
    cross join lateral private.progress_row(e.id) p
   where e.participant_id = (select auth.uid()) and e.status in ('active', 'completed')
     and coalesce(private.current_account_active(), false);
$$;

do $$
declare f text;
begin
  foreach f in array array['public.record_chapter_opened(uuid)', 'public.programme_study_progress(uuid)', 'public.my_study_progress()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
