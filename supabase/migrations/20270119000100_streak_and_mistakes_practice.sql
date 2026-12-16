-- Phase 60 (proposed designs PD-10.5, PD-11.3): learning streak and "practise my mistakes".
-- Both come only from the person's own recorded mock tests and exam attempts. Nothing is estimated.

-- Days (UTC) on which the person submitted a mock test or an exam attempt, and the run of consecutive days up to today
-- or yesterday. A day with nothing submitted ends the streak.
create or replace function public.my_activity_streak()
returns table (current_streak integer, longest_streak integer, active_days integer, last_active date)
language plpgsql stable security definer set search_path = '' as $$
declare v_days date[]; v_d date; v_prev date; v_run integer := 0; v_best integer := 0; v_cur integer := 0; v_last date;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select coalesce(array_agg(d order by d), '{}') into v_days from (
    select (m.submitted_at at time zone 'UTC')::date d from public.mock_tests m where m.participant_id = auth.uid() and m.status = 'submitted' and m.submitted_at is not null
    union
    select (a.submitted_at at time zone 'UTC')::date from public.exam_attempts a where a.participant_id = auth.uid() and a.status = 'submitted' and a.submitted_at is not null
  ) x;
  foreach v_d in array v_days loop
    if v_prev is not null and v_d = v_prev + 1 then v_run := v_run + 1; else v_run := 1; end if;
    v_best := greatest(v_best, v_run);
    v_prev := v_d;
  end loop;
  v_last := v_prev;
  if v_last is not null and v_last >= (now() at time zone 'UTC')::date - 1 then v_cur := v_run; end if;
  return query select v_cur, v_best, coalesce(array_length(v_days, 1), 0), v_last;
end;
$$;

-- A mock test made only of questions the person's most recent answer to was wrong (from submitted mock tests and exams).
create or replace function public.start_mock_test_from_mistakes(p_chapter_ids uuid[], p_count integer)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_n integer; v_ids uuid[]; v_id uuid; v_i integer; v_chapters uuid[];
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_chapters from unnest(coalesce(p_chapter_ids, '{}')) x;
  if coalesce(array_length(v_chapters, 1), 0) = 0 then
    raise exception 'Choose at least one chapter' using errcode = '22023';
  end if;
  if p_count is null or p_count not between 1 and 200 then
    raise exception 'Choose between 1 and 200 questions' using errcode = '22023';
  end if;
  if (select count(distinct c.programme_id) from public.exam_chapters c where c.id = any (v_chapters) and c.status = 'active') <> 1
     or (select count(*) from public.exam_chapters c where c.id = any (v_chapters) and c.status = 'active') <> array_length(v_chapters, 1) then
    raise exception 'Choose active chapters of one programme' using errcode = '23514';
  end if;
  select c.programme_id into v_prog from public.exam_chapters c where c.id = v_chapters[1];
  if not exists (select 1 from public.enrolments e where e.programme_id = v_prog and e.participant_id = auth.uid() and e.status in ('active', 'completed')) then
    raise exception 'You need an enrolment in this programme' using errcode = '42501';
  end if;
  select coalesce(array_agg(question_id), '{}') into v_ids from (
    select l.question_id
      from (
        select distinct on (z.question_id) z.question_id, z.correct
          from (
            select s.question_id, m.submitted_at as at, coalesce(o.is_correct, false) as correct
              from public.mock_test_questions s
              join public.mock_tests m on m.id = s.mock_id and m.participant_id = auth.uid() and m.status = 'submitted'
              left join public.assessment_options o on o.id = s.option_id
             where s.option_id is not null
            union all
            select x.question_id, a.submitted_at, coalesce(o.is_correct, false)
              from public.exam_answers x
              join public.exam_attempts a on a.id = x.attempt_id and a.participant_id = auth.uid() and a.status = 'submitted'
              left join public.assessment_options o on o.id = x.option_id
             where x.option_id is not null
          ) z
         where z.at is not null
         order by z.question_id, z.at desc
      ) l
      join public.assessment_questions q on q.id = l.question_id and q.status = 'active' and q.chapter_id = any (v_chapters)
     where not l.correct
     order by random()
     limit p_count
  ) pick;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then raise exception 'No mistakes recorded yet in these chapters' using errcode = '23514'; end if;
  insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count)
  values (auth.uid(), v_prog, v_chapters, v_n) returning id into v_id;
  for v_i in 1..v_n loop
    insert into public.mock_test_questions (mock_id, question_id, position) values (v_id, v_ids[v_i], v_i);
  end loop;
  return v_id;
end;
$$;

revoke execute on function public.my_activity_streak() from public, anon;
grant execute on function public.my_activity_streak() to authenticated;
revoke execute on function public.start_mock_test_from_mistakes(uuid[], integer) from public, anon;
grant execute on function public.start_mock_test_from_mistakes(uuid[], integer) to authenticated;
