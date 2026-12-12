-- Online MCQ exam (M08) — proposed design PD-08.2
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-EXAM', 'Exam programme', 'published');
select tests.lives($$insert into public.assessments (programme_id, title, pass_mark, max_score, duration_minutes) select id, 'MCQ test', 50, 100, 30 from public.programmes where code = 'PRG-EXAM'$$, 'an assessment with a time limit is created');
select tests.throws($$update public.assessments set duration_minutes = 0 where title = 'MCQ test'$$, 'a zero time limit is refused', '23514');
update public.assessments set status = 'published' where title = 'MCQ test';
select tests.throws($$select public.import_exam_questions((select id from public.assessments where title = 'MCQ test'), '[{"prompt":"Q?","options":[{"text":"a","correct":true},{"text":"b","correct":true}]}]'::jsonb)$$, 'two correct options are refused', '22023');
select tests.throws($$select public.import_exam_questions((select id from public.assessments where title = 'MCQ test'), '[{"prompt":"Q?","options":[{"text":"a","correct":true}]}]'::jsonb)$$, 'a single option is refused', '22023');
select tests.throws($$select public.import_exam_questions((select id from public.assessments where title = 'MCQ test'), '[]'::jsonb)$$, 'an empty list is refused', '22023');
select tests.ok(public.import_exam_questions((select id from public.assessments where title = 'MCQ test'),
  '[{"prompt":"Capital of France?","marks":2,"explanation":"Paris.","options":[{"text":"Paris","correct":true},{"text":"Rome"},{"text":"Madrid"}]},
    {"prompt":"2+2?","options":[{"text":"3"},{"text":"4","correct":true}]},
    {"prompt":"Pick the prime","marks":1,"options":[{"text":"9"},{"text":"7","correct":true},{"text":"8"},{"text":"6"}]}]'::jsonb) = 3, 'three questions are imported');
select tests.ok((select count(*) from public.exam_answer_key((select id from public.assessments where title = 'MCQ test'))) = 9, 'the manager reads the answer key (9 options)');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select * from public.exam_answer_key((select id from public.assessments where title = 'MCQ test'))$$, 'a non-manager cannot read the key', '42501');
select tests.throws($$select public.import_exam_questions((select id from public.assessments where title = 'MCQ test'), '[]'::jsonb)$$, 'a non-manager cannot import', '42501');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.start_exam((select id from public.assessments where title = 'MCQ test'))$$, 'no exam without an active enrolment', '42501');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-EXAM'))$$, 'the participant enrols');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;
select set_config('test.a', (select id::text from public.assessments where title = 'MCQ test'), false);
select set_config('test.q1', (select id::text from public.assessment_questions where prompt = 'Capital of France?'), false);
select set_config('test.q2', (select id::text from public.assessment_questions where prompt = '2+2?'), false);
select set_config('test.q3', (select id::text from public.assessment_questions where prompt = 'Pick the prime'), false);
select set_config('test.o1', (select o.id::text from public.assessment_options o where o.question_id = current_setting('test.q1')::uuid and o.is_correct), false);
select set_config('test.o1w', (select o.id::text from public.assessment_options o where o.question_id = current_setting('test.q1')::uuid and not o.is_correct limit 1), false);
select set_config('test.o2', (select o.id::text from public.assessment_options o where o.question_id = current_setting('test.q2')::uuid and o.is_correct), false);
select set_config('test.o3w', (select o.id::text from public.assessment_options o where o.question_id = current_setting('test.q3')::uuid and not o.is_correct limit 1), false);

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select is_correct from public.assessment_options$$, 'the answer key column is not readable', '42501');
select tests.throws($$select explanation from public.assessment_questions$$, 'the explanation column is not readable', '42501');
select tests.ok((select count(*) from public.assessment_questions) = 0, 'questions are invisible before an attempt starts');
select tests.ok((select count(*) from public.my_exams()) = 1, 'the exam is listed for the participant');
select tests.lives($$select public.start_exam(current_setting('test.a')::uuid)$$, 'the exam starts');
select set_config('test.att', (select id::text from public.exam_attempts limit 1), false);
select tests.ok((select expires_at is not null from public.exam_attempts limit 1), 'the time limit is set');
select tests.ok((select count(*) from public.assessment_questions) = 3 and (select count(*) from public.assessment_options) = 9, 'questions and options are visible during the attempt');
select tests.ok((select id from public.start_exam(current_setting('test.a')::uuid)) = current_setting('test.att')::uuid, 'starting again resumes the same attempt');
select tests.throws($$select public.exam_review(current_setting('test.att')::uuid)$$, 'no review before submitting', '42501');
select tests.throws($$select public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q1')::uuid, current_setting('test.o2')::uuid)$$, 'an option from another question is refused', '23514');
select tests.lives($$select public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q1')::uuid, current_setting('test.o1w')::uuid)$$, 'an answer is saved');
select tests.lives($$select public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q1')::uuid, current_setting('test.o1')::uuid)$$, 'the answer can be changed');
select tests.lives($$select public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q2')::uuid, current_setting('test.o2')::uuid)$$, 'a second answer is saved');
select tests.lives($$select public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q3')::uuid, current_setting('test.o3w')::uuid)$$, 'a wrong third answer is saved');
select tests.ok((select count(*) from public.exam_answers) = 3, 'one stored answer per question');
select tests.throws($$update public.exam_attempts set raw_score = 99$$, 'the score cannot be written directly', '42501');
select tests.ok((select status::text from public.submit_exam(current_setting('test.att')::uuid)) = 'submitted', 'the exam is submitted');
select tests.ok((select raw_score from public.exam_attempts) = 3 and (select total_marks from public.exam_attempts) = 4, 'raw 3 of 4 marks (2 + 1 correct)');
select tests.ok((select score from public.assessment_results where is_current) = 75 and (select outcome::text from public.assessment_results where is_current) = 'pass', 'scaled to 75 of 100 and passed');
select tests.ok((select count(*) from public.exam_review(current_setting('test.att')::uuid) where is_correct) = 3, 'the review now shows the key');
select tests.ok((select count(*) from public.exam_review(current_setting('test.att')::uuid) where chosen) = 3, 'and the participant''s choices');
select tests.ok((select status::text from public.start_exam(current_setting('test.a')::uuid)) = 'submitted', 'a second sitting returns the finished attempt');
select tests.ok((select status::text from public.save_exam_answer(current_setting('test.att')::uuid, current_setting('test.q2')::uuid, current_setting('test.o2')::uuid)) = 'submitted', 'answers after submission change nothing');
select tests.ok((select raw_score from public.exam_attempts) = 3, 'score unchanged');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.import_exam_questions(current_setting('test.a')::uuid, '[{"prompt":"x","options":[{"text":"a","correct":true},{"text":"b"}]}]'::jsonb)$$, 'questions cannot be replaced after an attempt', '23514');
select tests.throws($$select public.void_exam_attempt(current_setting('test.att')::uuid, 'no')$$, 'voiding needs a reason', '22023');
select tests.lives($$select public.void_exam_attempt(current_setting('test.att')::uuid, 'Retake allowed by assessor')$$, 'an assessor voids the attempt');
select tests.ok((select count(*) from public.assessment_results where is_current) = 0, 'the voided result is no longer current');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.start_exam(current_setting('test.a')::uuid)$$, 'a retake starts after voiding');
select tests.ok((select count(*) from public.exam_attempts where status <> 'voided') = 1, 'one live attempt');
reset role;

-- expiry: force the retake past its deadline, then the next call scores what was saved
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.save_exam_answer((select id from public.exam_attempts where status = 'in_progress'), current_setting('test.q2')::uuid, current_setting('test.o2')::uuid)$$, 'one answer on the retake');
reset role;
update public.exam_attempts set expires_at = now() - interval '1 minute' where status = 'in_progress';
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.my_exams() where attempt_status = 'submitted') = 1, 'an expired attempt is auto-submitted when listed');
select tests.ok((select score from public.assessment_results where is_current) = 25, 'scored on the saved answer only (1 of 4 marks = 25)');
reset role;

-- another participant cannot touch the attempt
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.exam_attempts) = 0, 'other participants see no attempts');
select tests.throws($$select public.submit_exam((select id from public.exam_attempts limit 1))$$, 'and cannot submit another person''s attempt', 'P0002');
reset role;
rollback;
