-- Phase 69: a final exam can be taken 3 times, with 2 days between attempts — proposed design PD-08.9
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-LIMIT', 'Attempt limit programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-LIMIT'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Only chapter');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Only chapter'), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 30) n));
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 5, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);
reset role;

select tests.ok((select max_attempts = 3 and attempt_gap_days = 2 from public.assessments where id = current_setting('test.a')::uuid), 'a final exam allows 3 attempts with a 2-day gap by default');

select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
select tests.ok((select attempts_used = 0 and attempts_left = 3 and next_attempt_at is null from public.my_exam_limits() where assessment_id = current_setting('test.a')::uuid), 'before any attempt: 3 left, nothing to wait for');

-- attempt 1 (empty, so it fails)
select set_config('test.att1', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.submit_exam(current_setting('test.att1')::uuid);
select tests.ok((select attempts_used = 1 and attempts_left = 2 and next_attempt_at > now() + interval '47 hours' from public.my_exam_limits() where assessment_id = current_setting('test.a')::uuid), 'after one attempt: 2 left and the next opens in about 2 days');
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'a new attempt before the 2-day gap is refused', '23514');
reset role;

-- 3 days later: attempt 2
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att1')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select attempts_left = 2 and next_attempt_at < now() from public.my_exam_limits() where assessment_id = current_setting('test.a')::uuid), 'after the gap the next attempt is open');
select set_config('test.att2', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.submit_exam(current_setting('test.att2')::uuid);
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'the gap applies after every attempt', '23514');
reset role;

-- another 3 days: attempt 3
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att2')::uuid;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att3', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.submit_exam(current_setting('test.att3')::uuid);
reset role;

-- a further 3 days: the 4th attempt is refused because all 3 are used
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att3')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'a 4th attempt is refused', '23514');
select tests.ok((select attempts_used = 3 and attempts_left = 0 from public.my_exam_limits() where assessment_id = current_setting('test.a')::uuid), 'the person sees 0 attempts left');

-- withdrawing and enrolling again does not give new attempts
select public.withdraw_enrolment((select id from public.enrolments where participant_id = auth.uid() and programme_id = current_setting('test.prog')::uuid and status = 'active'));
select public.request_enrolment(current_setting('test.prog')::uuid);
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'enrolling again does not reset the attempts', '23514');
reset role;

-- a voided attempt does not count
update public.exam_attempts set status = 'voided' where id = current_setting('test.att3')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select attempts_used = 2 and attempts_left = 1 from public.my_exam_limits() where assessment_id = current_setting('test.a')::uuid), 'a voided attempt is not counted');
select tests.lives($$select public.start_exam(current_setting('test.a')::uuid)$$, 'the person can attempt again once an attempt is voided');
reset role;

-- another person is not affected by this person's attempts
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok(not exists (select 1 from public.my_exam_limits()), 'someone not enrolled sees no attempt limits');
reset role;
rollback;
