-- Phase 89 — Full mock test, and one book with its cover for a course without chapters (proposed design PD-08.10).
-- Decided by the Project Authority on 30 Dec 2026:
--   * A course WITH chapters keeps chapter-wise study material and chapter-wise mock tests, and also offers a full
--     mock test over all chapters: 30% Basic, 60% Intermediate, 10% Hard.
--   * A course WITHOUT chapters has one book, shown by course name and the book's cover page, and one mock test over
--     the whole syllabus (the same 30 / 60 / 10 mix).
--   * Opening that book shows 50% progress; passing the final exam still shows 100%.
-- A "course without chapters" is what the course builder already stores: one chapter named like the course.
-- Nothing is removed: chapters, files, questions and past mock tests are kept.

create or replace function private.is_whole_course(p_programme_id uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 1 and coalesce(bool_and(lower(btrim(c.title)) = lower(btrim(p.name))), false)
    from public.exam_chapters c join public.programmes p on p.id = c.programme_id
   where c.programme_id = p_programme_id and c.status = 'active';
$$;
revoke execute on function private.is_whole_course(uuid) from public, anon, authenticated;

-- Renaming a course without chapters renames its single chapter too, so it stays a course without chapters.
create or replace function private.keep_whole_course_chapter_name()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.exam_chapters c set title = btrim(new.name)
   where c.programme_id = new.id and c.status = 'active' and lower(btrim(c.title)) = lower(btrim(old.name))
     and (select count(*) from public.exam_chapters x where x.programme_id = new.id and x.status = 'active') = 1;
  return null;
end;
$$;
revoke execute on function private.keep_whole_course_chapter_name() from public, anon, authenticated;
create trigger programmes_keep_whole_course_chapter_name after update of name on public.programmes
  for each row when (old.name is distinct from new.name) execute function private.keep_whole_course_chapter_name();

-- A whole book is larger than one chapter: 25 MB becomes 50 MB. The bucket also takes the cover picture (JPEG).
alter table public.exam_chapters drop constraint exam_chapters_material_size_check;
alter table public.exam_chapters
  add constraint exam_chapters_material_size_check check (material_size is null or material_size between 1 and 52428800),
  add column material_cover_path text;
update storage.buckets
   set file_size_limit = 52428800, allowed_mime_types = array['application/pdf', 'image/jpeg']
 where id = 'course-materials';

-- The cover can be read by whoever can read the file it belongs to.
create or replace function private.can_read_course_material(p_object_name text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_material_path(p_object_name)), false)
      or exists (
        select 1
        from public.exam_chapters c
        join public.enrolments e on e.programme_id = c.programme_id
        where (c.material_path = p_object_name or c.material_cover_path = p_object_name)
          and c.status = 'active'
          and e.participant_id = (select auth.uid())
          and e.status in ('active', 'completed')
      );
$$;

-- The same function with an optional cover; the earlier four-argument call keeps working.
drop function public.set_chapter_material(uuid, text, text, integer);
create function public.set_chapter_material(p_chapter_id uuid, p_path text, p_name text, p_size integer,
                                            p_cover_path text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_prefix text;
begin
  if not coalesce(private.has_programme_permission('assessment.manage', null, private.programme_of_chapter(p_chapter_id)), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id and status = 'active';
  if v_prog is null then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
  v_prefix := v_prog::text || '/' || p_chapter_id::text || '/';
  if p_path is null or left(p_path, char_length(v_prefix)) <> v_prefix
     or (p_cover_path is not null and left(p_cover_path, char_length(v_prefix)) <> v_prefix) then
    raise exception 'The file is not stored under this chapter' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then
    raise exception 'A file name is required' using errcode = '22023';
  end if;
  if p_size is null or p_size not between 1 and 52428800 then
    raise exception 'The file must be between 1 byte and 50 MB' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'course-materials' and o.name = p_path)
     or (p_cover_path is not null
         and not exists (select 1 from storage.objects o where o.bucket_id = 'course-materials' and o.name = p_cover_path)) then
    raise exception 'The file has not been uploaded' using errcode = 'P0002';
  end if;
  update public.exam_chapters
     set material_path = p_path, material_name = btrim(p_name), material_size = p_size,
         material_cover_path = p_cover_path, material_updated_at = now()
   where id = p_chapter_id;
end;
$$;
revoke execute on function public.set_chapter_material(uuid, text, text, integer, text) from public, anon;
grant execute on function public.set_chapter_material(uuid, text, text, integer, text) to authenticated;

drop function public.my_study_material();
create function public.my_study_material()
returns table (programme_id uuid, programme_name text, chapter_id uuid, chapter_title text, chapter_sequence smallint,
               material_path text, material_name text, material_size integer, whole_course boolean, cover_path text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, c.id, c.title, c.sequence, c.material_path, c.material_name, c.material_size,
         private.is_whole_course(p.id), c.material_cover_path
  from public.enrolments e
  join public.programmes p on p.id = e.programme_id
  join public.exam_chapters c on c.programme_id = e.programme_id and c.status = 'active'
  where e.participant_id = (select auth.uid()) and e.status in ('active', 'completed')
  order by p.name, c.sequence;
$$;
revoke execute on function public.my_study_material() from public, anon;
grant execute on function public.my_study_material() to authenticated;

-- Opening the one book of a course without chapters is half way; only the change from the earlier function is that line.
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
           when s.chapters_total > 0 and private.is_whole_course(e.programme_id) then (50 * s.chapters_opened) / s.chapters_total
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

-- Full mock test: every active chapter of one course, 30% Basic, 60% Intermediate, 10% Hard. When a level has too
-- few questions the others fill the gap (Intermediate first, then Basic, then Hard).
alter table public.mock_tests add column is_full boolean not null default false;

create or replace function public.start_full_mock_test(p_programme_id uuid, p_count integer)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_chapters uuid[]; v_ids uuid[] := '{}'; v_id uuid; v_i integer; v_n integer; v_rem integer;
  v_ab integer; v_ai integer; v_ah integer; v_b integer; v_in integer; v_h integer;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_count is null or p_count not between 1 and 200 then
    raise exception 'Choose between 1 and 200 questions' using errcode = '22023';
  end if;
  if not exists (select 1 from public.enrolments e where e.programme_id = p_programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed')) then
    raise exception 'You need an enrolment in this programme' using errcode = '42501';
  end if;
  select coalesce(array_agg(c.id order by c.sequence), '{}') into v_chapters
    from public.exam_chapters c where c.programme_id = p_programme_id and c.status = 'active';
  select count(*) filter (where q.level = 'basic')::integer, count(*) filter (where q.level = 'intermediate')::integer,
         count(*) filter (where q.level = 'hard')::integer
    into v_ab, v_ai, v_ah
    from public.assessment_questions q where q.chapter_id = any (v_chapters) and q.status = 'active';
  v_n := least(p_count, v_ab + v_ai + v_ah);
  if v_n = 0 then raise exception 'This course has no questions yet' using errcode = '23514'; end if;

  v_h := least(round(v_n * 0.1)::integer, v_ah);
  v_b := least(round(v_n * 0.3)::integer, v_ab);
  v_in := least(v_n - round(v_n * 0.1)::integer - round(v_n * 0.3)::integer, v_ai);
  v_rem := v_n - v_h - v_b - v_in;
  v_in := v_in + least(v_rem, v_ai - v_in);
  v_rem := v_n - v_h - v_b - v_in;
  v_b := v_b + least(v_rem, v_ab - v_b);
  v_rem := v_n - v_h - v_b - v_in;
  v_h := v_h + least(v_rem, v_ah - v_h);

  if v_b > 0 then v_ids := v_ids || private.draw_questions(v_chapters, v_b, '{}', array['basic']); end if;
  if v_in > 0 then v_ids := v_ids || private.draw_questions(v_chapters, v_in, '{}', array['intermediate']); end if;
  if v_h > 0 then v_ids := v_ids || private.draw_questions(v_chapters, v_h, '{}', array['hard']); end if;
  select array_agg(x order by random()) into v_ids from unnest(v_ids) x;
  v_n := array_length(v_ids, 1);

  insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count, is_full)
  values (auth.uid(), p_programme_id, v_chapters, v_n, true) returning id into v_id;
  for v_i in 1..v_n loop
    insert into public.mock_test_questions (mock_id, question_id, position) values (v_id, v_ids[v_i], v_i);
  end loop;
  return v_id;
end;
$$;
revoke execute on function public.start_full_mock_test(uuid, integer) from public, anon;
grant execute on function public.start_full_mock_test(uuid, integer) to authenticated;

-- question_count: what a chapter-wise mock can use (Basic and Intermediate). full_count: every level, for the full mock.
drop function public.mock_chapters();
create function public.mock_chapters()
returns table (chapter_id uuid, programme_id uuid, programme_name text, chapter_title text, question_count integer,
               full_count integer, whole_course boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.programme_id, p.name::text, c.title,
         (select count(*)::integer from public.assessment_questions q where q.chapter_id = c.id and q.status = 'active' and q.level <> 'hard'),
         (select count(*)::integer from public.assessment_questions q where q.chapter_id = c.id and q.status = 'active'),
         private.is_whole_course(c.programme_id)
  from public.exam_chapters c
  join public.programmes p on p.id = c.programme_id
  where c.status = 'active' and auth.uid() is not null
    and exists (select 1 from public.enrolments e where e.programme_id = c.programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed'))
  order by p.name, c.sequence;
$$;
revoke execute on function public.mock_chapters() from public, anon;
grant execute on function public.mock_chapters() to authenticated;

drop function public.my_mock_tests();
create function public.my_mock_tests()
returns table (id uuid, programme_name text, chapter_titles text[], question_count smallint, status text,
               started_at timestamptz, submitted_at timestamptz, raw_score numeric, total_marks numeric,
               duration_minutes smallint, expires_at timestamptz, is_full boolean, programme_id uuid)
language sql stable security definer set search_path = '' as $$
  select m.id, p.name::text,
         (select array_agg(c.title order by c.sequence) from public.exam_chapters c where c.id = any (m.chapter_ids)),
         m.question_count, m.status::text, m.started_at, m.submitted_at, m.raw_score, m.total_marks,
         m.duration_minutes, m.expires_at, m.is_full, m.programme_id
  from public.mock_tests m join public.programmes p on p.id = m.programme_id
  where m.participant_id = auth.uid() order by m.started_at desc limit 100;
$$;
revoke execute on function public.my_mock_tests() from public, anon;
grant execute on function public.my_mock_tests() to authenticated;
