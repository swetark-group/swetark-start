-- M08 automatic final exam and fresh papers on repeat attempts — proposed design PD-08.5
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-AUTO', 'Auto programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-AUTO'), false);
select tests.ok((select count(*) from public.assessments where programme_id = current_setting('test.prog')::uuid) = 0, 'no exam exists before any questions are uploaded');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Only chapter');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Only chapter'), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 12) n));
select tests.ok((select count(*) = 1 and bool_and(draw_count = 100 and pass_mark = 50 and max_score = 100 and status = 'published') from public.assessments where programme_id = current_setting('test.prog')::uuid), 'uploading questions creates a published final exam of 100 questions, pass mark 50');
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  '[{"prompt":"One more","options":[{"text":"a","correct":true},{"text":"b"}]}]'::jsonb);
select tests.ok((select count(*) from public.assessments where programme_id = current_setting('test.prog')::uuid) = 1, 'a second upload does not create another exam');
select tests.throws($$select public.set_final_exam_settings(current_setting('test.prog')::uuid, 0, null, 50)$$, 'a draw size of zero is refused', '22023');
select tests.lives($$select public.set_final_exam_settings(current_setting('test.prog')::uuid, 10, 30, 50)$$, 'the final exam settings can be tuned');
select tests.ok((select draw_count = 10 and duration_minutes = 30 from public.assessments where programme_id = current_setting('test.prog')::uuid), 'the settings are saved');
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.set_final_exam_settings(current_setting('test.prog')::uuid, 5, null, 50)$$, 'a participant cannot change the exam settings', '42501');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
reset role;

select tests.authenticate_as('participant@stdp.test');
select set_config('test.att1', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select tests.ok((select count(*) from public.exam_paper(current_setting('test.att1')::uuid) where option_sequence = 1) = 10, 'the first paper has 10 questions');
select public.submit_exam(current_setting('test.att1')::uuid);
reset role;
-- three days pass since the first attempt (the rule asks for a 2-day gap between attempts)
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att1')::uuid;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att2', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
reset role;
-- the bank has 13 questions: attempt 1 saw 10, so the 3 unseen ones must all be on attempt 2
select tests.ok((select count(*) from public.exam_attempt_questions s2
                  where s2.attempt_id = current_setting('test.att2')::uuid
                    and s2.question_id not in (select question_id from public.exam_attempt_questions where attempt_id = current_setting('test.att1')::uuid)) = 3,
                'a repeat attempt includes every question not seen before');
select tests.ok((select count(*) from public.exam_attempt_questions where attempt_id = current_setting('test.att2')::uuid) = 10, 'the repeat paper still has 10 questions');
rollback;
