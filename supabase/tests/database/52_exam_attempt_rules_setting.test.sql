-- Phase 70: attempts and gap can be changed from the application — proposed design PD-08.9
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-RULES', 'Attempt rules programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-RULES'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Only chapter');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Only chapter'), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 30) n));
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 5, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);

select tests.lives($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 2, 0)$$, 'an administrator sets 2 attempts with no gap');
select tests.ok((select max_attempts = 2 and attempt_gap_days = 0 from public.assessments where id = current_setting('test.a')::uuid), 'the new numbers are stored');
select tests.throws($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 0, 2)$$, 'zero attempts is refused', '22023');
select tests.throws($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 21, 2)$$, 'more than 20 attempts is refused', '22023');
select tests.throws($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 3, -1)$$, 'a negative gap is refused', '22023');
select tests.throws($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 3, 366)$$, 'a gap over a year is refused', '22023');
select tests.throws($$select public.set_exam_attempt_rules('00000000-0000-0000-0000-000000000000', 3, 2)$$, 'a programme without a final exam is refused', 'P0002');
reset role;

-- the participant cannot change the rules
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.set_exam_attempt_rules(current_setting('test.prog')::uuid, 20, 0)$$, 'a participant cannot change the rules', '42501');

-- the new numbers are what start_exam uses: 2 attempts, no gap
select public.request_enrolment(current_setting('test.prog')::uuid);
select set_config('test.att1', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.submit_exam(current_setting('test.att1')::uuid);
select tests.lives($$select public.start_exam(current_setting('test.a')::uuid)$$, 'with no gap the second attempt can start at once');
select public.submit_exam((select id from public.exam_attempts where participant_id = auth.uid() and status = 'in_progress'));
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'the third attempt is refused when 2 are allowed', '23514');
reset role;
rollback;
