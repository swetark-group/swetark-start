-- Phase 65 (proposed design PD-08.5): optional countdown timer for mock tests.
-- The student chooses to time a mock test and how many minutes; the clock is kept by the server
-- (expires_at), answers are refused once time is up, and the screen submits automatically at zero.
-- Final exams already have their own timer (assessments.duration_minutes -> exam_attempts.expires_at).

alter table public.mock_tests
  add column duration_minutes smallint check (duration_minutes is null or duration_minutes between 1 and 600),
  add column expires_at timestamptz;

create or replace function public.set_mock_test_timer(p_mock_id uuid, p_minutes integer)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_expires timestamptz;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_minutes is null or p_minutes not between 1 and 600 then
    raise exception 'Choose between 1 and 600 minutes' using errcode = '22023';
  end if;
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'in_progress') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  v_expires := now() + make_interval(mins => p_minutes);
  update public.mock_tests set duration_minutes = p_minutes, expires_at = v_expires
   where id = p_mock_id and duration_minutes is null;
  if not found then
    raise exception 'This mock test already has a timer' using errcode = '23514';
  end if;
  return v_expires;
end;
$$;

create or replace function public.save_mock_answer(p_mock_id uuid, p_question_id uuid, p_option_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'in_progress') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  if exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.expires_at is not null and now() > m.expires_at + interval '10 seconds') then
    raise exception 'Time is up for this mock test' using errcode = '23514';
  end if;
  if not exists (select 1 from public.assessment_options o where o.id = p_option_id and o.question_id = p_question_id) then
    raise exception 'That answer does not belong to this question' using errcode = '23514';
  end if;
  update public.mock_test_questions set option_id = p_option_id where mock_id = p_mock_id and question_id = p_question_id;
  if not found then raise exception 'That question is not in this mock test' using errcode = '23514'; end if;
end;
$$;

drop function public.my_mock_tests();
create function public.my_mock_tests()
returns table (id uuid, programme_name text, chapter_titles text[], question_count smallint, status text,
               started_at timestamptz, submitted_at timestamptz, raw_score numeric, total_marks numeric,
               duration_minutes smallint, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, p.name::text,
         (select array_agg(c.title order by c.sequence) from public.exam_chapters c where c.id = any (m.chapter_ids)),
         m.question_count, m.status::text, m.started_at, m.submitted_at, m.raw_score, m.total_marks,
         m.duration_minutes, m.expires_at
  from public.mock_tests m join public.programmes p on p.id = m.programme_id
  where m.participant_id = auth.uid() order by m.started_at desc limit 100;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.set_mock_test_timer(uuid, integer)', 'public.save_mock_answer(uuid, uuid, uuid)', 'public.my_mock_tests()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
