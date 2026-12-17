-- M08 chapter banks, drawn final exams and mock tests — proposed design PD-08.4
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-BANK', 'Bank programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-BANK'), false);
select tests.lives($$select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Chapter A')$$, 'a chapter is created');
select tests.throws($$select public.create_exam_chapter(current_setting('test.prog')::uuid, ' chapter a ')$$, 'a duplicate chapter name is refused', '23505');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Chapter B');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Chapter C');
select set_config('test.ca', (select id::text from public.exam_chapters where title = 'Chapter A'), false);
select set_config('test.cb', (select id::text from public.exam_chapters where title = 'Chapter B'), false);
select set_config('test.cc', (select id::text from public.exam_chapters where title = 'Chapter C'), false);
-- 20 questions in A and B, 4 in C
select tests.ok((select added from public.import_chapter_questions(current_setting('test.ca')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'A question ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 20) n))) = 20, 'twenty questions are added to chapter A');
select tests.ok((select skipped from public.import_chapter_questions(current_setting('test.ca')::uuid,
  '[{"prompt":"a question 1","options":[{"text":"x","correct":true},{"text":"y"}]},{"prompt":"New one","options":[{"text":"x","correct":true},{"text":"y"}]}]'::jsonb)) = 1, 'an existing question is skipped, not duplicated');
select public.import_chapter_questions(current_setting('test.cb')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'B question ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 20) n));
select public.import_chapter_questions(current_setting('test.cc')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'C question ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 4) n));
select tests.throws($$select public.import_chapter_questions(current_setting('test.ca')::uuid, '[{"prompt":"bad","options":[{"text":"a"},{"text":"b"}]}]'::jsonb)$$, 'a question with no correct option is refused', '22023');
select tests.lives($$insert into public.assessments (programme_id, title, pass_mark, max_score, duration_minutes, draw_count) values (current_setting('test.prog')::uuid, 'Final drawn', 50, 100, 120, 30)$$, 'a drawn final exam is created');
update public.assessments set status = 'published' where title = 'Final drawn';
select set_config('test.a', (select id::text from public.assessments where title = 'Final drawn'), false);
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.assessment_questions) = 0, 'a participant cannot read bank questions');
select tests.throws($$select * from public.bank_answer_key(current_setting('test.ca')::uuid)$$, 'a participant cannot read the bank key', '42501');
select tests.throws($$select public.start_mock_test(array[current_setting('test.ca')::uuid], 5)$$, 'no mock test without an enrolment', '42501');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('faculty@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
reset role;

select set_config('test.qa1', (select id::text from public.assessment_questions where prompt = 'A question 1' and chapter_id = current_setting('test.ca')::uuid), false);
select set_config('test.ob1', (select o.id::text from public.assessment_options o join public.assessment_questions q on q.id = o.question_id where q.prompt = 'B question 1' limit 1), false);
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.my_exams() where is_drawn and question_count = 30) = 1, 'the drawn exam is offered with 30 questions');
select set_config('test.att1', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select tests.ok((select count(*) from public.exam_paper(current_setting('test.att1')::uuid) where question_position is not null) = 60, 'the paper has 30 questions x 2 options');
select tests.ok((select count(distinct question_id) from public.exam_paper(current_setting('test.att1')::uuid)) = 30, 'thirty distinct questions');
select tests.ok(not exists (select 1 from public.exam_paper(current_setting('test.att1')::uuid) where option_text is null), 'options have text');
reset role;
select tests.ok((select count(*) from public.exam_attempt_questions q join public.assessment_questions x on x.id = q.question_id where q.attempt_id = current_setting('test.att1')::uuid and x.chapter_id = current_setting('test.cc')::uuid) = 4, 'the small chapter contributes all its questions, others share the rest');
select tests.ok((select count(*) from public.exam_attempt_questions q join public.assessment_questions x on x.id = q.question_id where q.attempt_id = current_setting('test.att1')::uuid and x.chapter_id = current_setting('test.ca')::uuid) between 12 and 14, 'chapter A gets an even share');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select id from public.start_exam(current_setting('test.a')::uuid)) = current_setting('test.att1')::uuid, 'starting again resumes the open attempt');
reset role;
select tests.authenticate_as('faculty@stdp.test');
select set_config('test.att2', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
reset role;
select tests.ok((select count(*) from (select question_id from public.exam_attempt_questions where attempt_id = current_setting('test.att1')::uuid
  except select question_id from public.exam_attempt_questions where attempt_id = current_setting('test.att2')::uuid) d) > 0, 'two participants get different papers');

-- the participant answers everything correctly except nothing: submit with no answers (score 0), then retry
select tests.authenticate_as('participant@stdp.test');
select public.submit_exam(current_setting('test.att1')::uuid);
select tests.ok((select outcome = 'fail' from public.my_exams() where is_drawn), 'an empty attempt fails');
reset role;
-- three days pass since the first attempt (the rule asks for a 2-day gap between attempts)
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att1')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.start_exam(current_setting('test.a')::uuid)$$, 'a new attempt is allowed after a fail and the gap');
select set_config('test.att3', (select id::text from public.exam_attempts where participant_id = auth.uid() and status = 'in_progress'), false);
-- answer every question correctly
select public.save_exam_answer(current_setting('test.att3')::uuid, p.question_id, p.option_id)
from public.exam_paper(current_setting('test.att3')::uuid) p
where p.option_text = 'right';
select tests.throws($$select public.save_exam_answer(current_setting('test.att3')::uuid, current_setting('test.qa1')::uuid, current_setting('test.ob1')::uuid)$$, 'an option of another question is refused', '23514');
select public.submit_exam(current_setting('test.att3')::uuid);
select tests.ok((select best_outcome = 'pass' and best_score > 90 from public.my_exams() where is_drawn), 'an almost-full-marks attempt passes (the one odd question was not answered by text)');
select tests.throws($$select public.start_exam(current_setting('test.a')::uuid)$$, 'no further attempt once passed (the certificate is issued and the enrolment is completed)', '42501');
select tests.ok((select count(*) from public.exam_review(current_setting('test.att3')::uuid)) = 60, 'the review shows the drawn paper');
reset role;
select tests.ok((select count(*) from public.assessment_results where is_current and participant_id = tests.user_id('participant@stdp.test')) = 1, 'exactly one current result');

-- best score is kept: faculty fails after passing? (faculty first passes, then cannot retry) -> check best logic on faculty instead
select tests.authenticate_as('faculty@stdp.test');
select public.submit_exam(current_setting('test.att2')::uuid);
select tests.ok((select score = 0 and not (outcome = 'pass') from public.assessment_results where participant_id = auth.uid() and is_current), 'a failed attempt is the current result until a better one exists');
reset role;
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att2')::uuid;
select tests.authenticate_as('faculty@stdp.test');
select set_config('test.att4', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.save_exam_answer(current_setting('test.att4')::uuid, p.question_id, p.option_id) from public.exam_paper(current_setting('test.att4')::uuid) p where p.option_text = 'right' and p.question_position <= 20;
select public.submit_exam(current_setting('test.att4')::uuid);
select tests.ok((select score > 0 from public.assessment_results where participant_id = auth.uid() and is_current), 'a better later attempt becomes the current result');
select tests.ok((select count(*) from public.assessment_results where participant_id = auth.uid() and is_current) = 1, 'still exactly one current result');
reset role;

-- mock tests
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.mock_chapters()) = 3, 'three chapters are offered for mock tests');
select tests.throws($$select public.start_mock_test('{}'::uuid[], 5)$$, 'a mock test needs a chapter', '22023');
select set_config('test.m1', (select public.start_mock_test(array[current_setting('test.ca')::uuid], 5)::text), false);
select tests.ok((select count(distinct question_id) from public.mock_paper(current_setting('test.m1')::uuid)) = 5, 'a single-chapter mock has 5 questions');
select tests.lives($$select public.start_mock_test(array[current_setting('test.ca')::uuid, current_setting('test.cc')::uuid], 10)$$, 'a multi-chapter mock is allowed');
select tests.throws($$select * from public.mock_review(current_setting('test.m1')::uuid)$$, 'no review before submitting', '42501');
select public.save_mock_answer(current_setting('test.m1')::uuid, p.question_id, p.option_id) from public.mock_paper(current_setting('test.m1')::uuid) p where p.option_text = 'right';
select tests.ok((select raw_score >= 4 and total_marks = 5 from public.submit_mock_test(current_setting('test.m1')::uuid)), 'the mock is scored');
select tests.ok((select count(*) from public.mock_review(current_setting('test.m1')::uuid)) = 10, 'the review shows the answers');
select tests.ok((select count(*) from public.assessment_results where participant_id = auth.uid()) = 2, 'mock tests add no assessment results (only the exam attempts)');
select tests.ok((select count(*) from public.my_mock_tests()) = 2, 'both mock tests are listed');
reset role;
select tests.authenticate_as('faculty@stdp.test');
select tests.throws($$select * from public.mock_paper(current_setting('test.m1')::uuid)$$, 'another participant cannot open the mock test', '42501');
select tests.ok((select count(*) from public.mock_tests) = 0, 'another participant cannot list it');
reset role;
rollback;
