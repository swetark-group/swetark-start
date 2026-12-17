-- Phase 65: optional mock test timer (proposed PD-08.6)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-TMR', 'Timer course', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-TMR'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Whole course');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Whole course' and programme_id = current_setting('test.prog')::uuid), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 3) n));
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment(id, true, null) from public.enrolments where programme_id = current_setting('test.prog')::uuid;
reset role;

select tests.authenticate_as('participant@stdp.test');
select set_config('test.m', public.start_mock_test(array[current_setting('test.ch')::uuid], 3)::text, false);
select tests.ok((select duration_minutes is null and expires_at is null from public.my_mock_tests() where id = current_setting('test.m')::uuid), 'a mock test is untimed unless the student chooses a timer');
select tests.throws(format($$select public.set_mock_test_timer('%s', 0)$$, current_setting('test.m')), 'minutes must be at least 1', '22023');
select tests.throws(format($$select public.set_mock_test_timer('%s', 601)$$, current_setting('test.m')), 'and at most 600', '22023');
select tests.lives(format($$select public.set_mock_test_timer('%s', 30)$$, current_setting('test.m')), 'a timer of 30 minutes is set');
select tests.ok((select duration_minutes = 30 and expires_at > now() + interval '29 minutes' and expires_at <= now() + interval '30 minutes' from public.my_mock_tests() where id = current_setting('test.m')::uuid), 'it ends 30 minutes from now');
select tests.throws(format($$select public.set_mock_test_timer('%s', 60)$$, current_setting('test.m')), 'the timer cannot be changed afterwards', '23514');
select tests.lives(format($$select public.save_mock_answer('%s', (select question_id from public.mock_paper('%s') limit 1), (select option_id from public.mock_paper('%s') limit 1))$$, current_setting('test.m'), current_setting('test.m'), current_setting('test.m')), 'answers are accepted while time remains');
reset role;

-- time runs out
update public.mock_tests set expires_at = now() - interval '1 minute' where id = current_setting('test.m')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.save_mock_answer('%s', (select question_id from public.mock_paper('%s') limit 1), (select option_id from public.mock_paper('%s') limit 1))$$, current_setting('test.m'), current_setting('test.m'), current_setting('test.m')), 'answers are refused after time is up', '23514');
select tests.lives(format($$select public.submit_mock_test('%s')$$, current_setting('test.m')), 'but the test can still be submitted');
select tests.throws(format($$select public.set_mock_test_timer('%s', 10)$$, current_setting('test.m')), 'a submitted test takes no timer', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_mock_test_timer('%s', 10)$$, current_setting('test.m')), 'nobody else can set a timer on it', '42501');
rollback;
