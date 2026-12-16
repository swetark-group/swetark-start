-- Phase 60: learning streak and practising mistakes (proposed PD-10.5, PD-11.3)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-MIST', 'Mistakes course', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-MIST'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Whole course');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Whole course' and programme_id = current_setting('test.prog')::uuid), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 4) n));
reset role;

select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment(id, true, null) from public.enrolments where programme_id = current_setting('test.prog')::uuid;
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select current_streak = 0 and active_days = 0 and last_active is null from public.my_activity_streak()), 'no activity, no streak');
select tests.throws($$select public.start_mock_test_from_mistakes(array[current_setting('test.ch')::uuid], 10)$$, 'nothing to practise before any mistakes', '23514');
select set_config('test.m1', public.start_mock_test(array[current_setting('test.ch')::uuid], 4)::text, false);
-- answer the first two questions wrongly and the last two rightly
select public.save_mock_answer(current_setting('test.m1')::uuid, p.question_id,
  (select q.option_id from public.mock_paper(current_setting('test.m1')::uuid) q
    where q.question_id = p.question_id and (q.option_text = 'right') = (p.question_position > 2)))
from (select distinct question_id, question_position from public.mock_paper(current_setting('test.m1')::uuid)) p;
select set_config('test.wrong', (select string_agg(question_id::text, ',') from (select distinct question_id, question_position from public.mock_paper(current_setting('test.m1')::uuid)) w where question_position <= 2), false);
select public.submit_mock_test(current_setting('test.m1')::uuid);
select tests.ok((select current_streak = 1 and longest_streak = 1 and active_days = 1 and last_active = (now() at time zone 'UTC')::date from public.my_activity_streak()), 'one day of activity is a streak of one');
reset role;
update public.mock_tests set submitted_at = now() - interval '1 second' where id = current_setting('test.m1')::uuid;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.m2', public.start_mock_test_from_mistakes(array[current_setting('test.ch')::uuid], 10)::text, false);
select tests.ok((select count(distinct question_id) = 2 from public.mock_paper(current_setting('test.m2')::uuid)), 'only the two wrongly answered questions come back');
select tests.ok((select count(*) = 2 and bool_and(position(question_id::text in current_setting('test.wrong')) > 0) from (select distinct question_id from public.mock_paper(current_setting('test.m2')::uuid)) r), 'they are the questions that were wrong');
-- answering them rightly clears them
select public.save_mock_answer(current_setting('test.m2')::uuid, p.question_id,
  (select q.option_id from public.mock_paper(current_setting('test.m2')::uuid) q where q.question_id = p.question_id and q.option_text = 'right'))
from (select distinct question_id from public.mock_paper(current_setting('test.m2')::uuid)) p;
select public.submit_mock_test(current_setting('test.m2')::uuid);
select tests.throws($$select public.start_mock_test_from_mistakes(array[current_setting('test.ch')::uuid], 10)$$, 'once corrected, no mistakes are left', '23514');
reset role;

-- an earlier run of days: the streak counts consecutive days only and ends after a gap
update public.mock_tests set submitted_at = now() - interval '1 day' where id = current_setting('test.m1')::uuid;
insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count, status, started_at, submitted_at)
values (tests.user_id('participant@stdp.test'), current_setting('test.prog')::uuid, array[current_setting('test.ch')::uuid], 1, 'submitted', now() - interval '5 days', now() - interval '5 days'),
       (tests.user_id('participant@stdp.test'), current_setting('test.prog')::uuid, array[current_setting('test.ch')::uuid], 1, 'submitted', now() - interval '6 days', now() - interval '6 days');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select current_streak = 2 and longest_streak = 2 and active_days = 4 from public.my_activity_streak()), 'yesterday and today make two; the older pair is separate');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select current_streak = 0 and active_days = 0 from public.my_activity_streak()), 'another person sees only their own activity');
rollback;
