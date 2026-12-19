-- Question levels: mock tests use Basic and Intermediate only; the final exam is mostly Hard and Intermediate.
-- Tests for 20270141000100_question_levels.sql
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-LVL', 'Levels programme', 'published'), ('PRG-LVL2', 'Short bank programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-LVL'), false);
select set_config('test.prog2', (select id::text from public.programmes where code = 'PRG-LVL2'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Main chapter');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Hard only chapter');
select public.create_exam_chapter(current_setting('test.prog2')::uuid, 'Short chapter');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Main chapter'), false);
select set_config('test.chh', (select id::text from public.exam_chapters where title = 'Hard only chapter'), false);
select set_config('test.ch2', (select id::text from public.exam_chapters where title = 'Short chapter'), false);

-- 20 basic, 10 intermediate, 10 hard (the level is written in any case)
select tests.ok((select added = 40 and skipped = 0 and updated = 0 from public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'level', case when n <= 20 then 'Basic' when n <= 30 then 'INTERMEDIATE' else 'hard' end,
     'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 40) n))),
  'forty questions with levels are added');
select tests.throws(format($$select public.import_chapter_questions('%s', '[{"prompt":"Bad level","level":"impossible","options":[{"text":"a","correct":true},{"text":"b"}]}]'::jsonb)$$, current_setting('test.ch')),
  'an unknown level is refused', '22023');
select tests.ok((select added = 1 from public.import_chapter_questions(current_setting('test.ch')::uuid,
  '[{"prompt":"No level given","options":[{"text":"a","correct":true},{"text":"b"}]}]'::jsonb)), 'a question with no level is added');
reset role;
select tests.ok((select level = 'intermediate' from public.assessment_questions where prompt = 'No level given'), 'and it is Intermediate');
select tests.authenticate_as('superadmin@stdp.test');
-- upload the same file again with a changed level and one unchanged
select tests.ok((select added = 0 and skipped = 1 and updated = 1 from public.import_chapter_questions(current_setting('test.ch')::uuid,
  '[{"prompt":"Q 1","level":"hard","options":[{"text":"right","correct":true},{"text":"wrong"}]},{"prompt":"Q 2","level":"basic","options":[{"text":"right","correct":true},{"text":"wrong"}]}]'::jsonb)),
  'uploading again updates a changed level and skips an unchanged question');
reset role;
select tests.ok((select level = 'hard' from public.assessment_questions where prompt = 'Q 1'), 'the existing question took the new level');
select tests.authenticate_as('superadmin@stdp.test');
-- put it back so the counts stay 20 / 10 / 10 (+1 intermediate)
select public.import_chapter_questions(current_setting('test.ch')::uuid, '[{"prompt":"Q 1","level":"basic","options":[{"text":"right","correct":true},{"text":"wrong"}]}]'::jsonb);
reset role;
select tests.ok((select count(*) filter (where level = 'basic') = 20 and count(*) filter (where level = 'intermediate') = 11 and count(*) filter (where level = 'hard') = 10
                 from public.assessment_questions where chapter_id = current_setting('test.ch')::uuid), 'the chapter has 20 Basic, 11 Intermediate and 10 Hard');
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 41 and count(*) filter (where level = 'hard') = 10 from public.bank_answer_key(current_setting('test.ch')::uuid) where option_sequence = 1)
                 and (select bool_and(level is not null) from public.bank_answer_key(current_setting('test.ch')::uuid)), 'the answer key shows each question''s level');
select tests.ok((select n = 10 from public.bank_level_counts(current_setting('test.prog')::uuid) where level = 'hard'), 'the level counts are available to administrators');

-- a chapter with only Hard questions
select public.import_chapter_questions(current_setting('test.chh')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'H ' || n, 'level', 'hard', 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 5) n));

-- final exam: 20 questions from a bank of 20 Basic / 11 Intermediate / 15 Hard -> 12 Hard (60%), 8 Intermediate (40%), no Basic
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 20, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid and draw_count is not null), false);
-- a short bank: 2 Hard, 3 Intermediate, 5 Basic. A final exam of 6 cannot be filled without Basic, so it is refused; of 5 it is 2 Hard + 3 Intermediate
select public.import_chapter_questions(current_setting('test.ch2')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'S ' || n, 'level', case when n <= 2 then 'hard' when n <= 5 then 'intermediate' else 'basic' end,
     'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 10) n));
select public.set_final_exam_settings(current_setting('test.prog2')::uuid, 6, null, 50);
select set_config('test.a2', (select id::text from public.assessments where programme_id = current_setting('test.prog2')::uuid and draw_count is not null), false);
reset role;

select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
select public.request_enrolment(current_setting('test.prog2')::uuid);
select tests.throws($$select level from public.assessment_questions$$, 'a participant cannot read the level of a question', '42501');
select tests.throws(format($$select * from public.bank_level_counts('%s')$$, current_setting('test.prog')), 'nor the level counts', '42501');
select tests.ok((select question_count = 31 from public.mock_chapters() where chapter_id = current_setting('test.ch')::uuid), 'a mock test chapter counts only the Basic and Intermediate questions (31 of 41)');
select tests.ok((select question_count = 0 from public.mock_chapters() where chapter_id = current_setting('test.chh')::uuid), 'a Hard-only chapter offers no mock questions');

-- mock tests never contain a Hard question
select set_config('test.mock', public.start_mock_test(array[current_setting('test.ch')::uuid, current_setting('test.chh')::uuid], 100)::text, false);
reset role;
select tests.ok((select count(*) = 31 from public.mock_test_questions where mock_id = current_setting('test.mock')::uuid), 'the mock test has the 31 Basic and Intermediate questions');
select tests.ok((select count(*) = 0 from public.mock_test_questions m join public.assessment_questions q on q.id = m.question_id
                  where m.mock_id = current_setting('test.mock')::uuid and q.level = 'hard'), 'and no Hard question');
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.start_mock_test(array['%s']::uuid[], 5)$$, current_setting('test.chh')), 'a mock test of a Hard-only chapter is refused', '23514');
select set_config('test.att', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select tests.throws(format($$select public.start_exam('%s')$$, current_setting('test.a2')), 'a final exam that Hard and Intermediate cannot fill is refused, not padded with Basic', '23514');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.set_final_exam_settings(current_setting('test.prog2')::uuid, 5, null, 50);
reset role;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att2', (select id::text from public.start_exam(current_setting('test.a2')::uuid)), false);
reset role;

select tests.ok((select count(*) = 20 from public.exam_attempt_questions where attempt_id = current_setting('test.att')::uuid), 'the final exam has 20 questions');
select tests.ok((select count(*) filter (where q.level = 'hard') = 12 and count(*) filter (where q.level = 'intermediate') = 8 and count(*) filter (where q.level = 'basic') = 0
                 from public.exam_attempt_questions s join public.assessment_questions q on q.id = s.question_id where s.attempt_id = current_setting('test.att')::uuid),
  'the final exam is 12 Hard (60%) and 8 Intermediate (40%), with no Basic');
select tests.ok((select count(*) = 5 and count(*) filter (where q.level = 'hard') = 2 and count(*) filter (where q.level = 'intermediate') = 3 and count(*) filter (where q.level = 'basic') = 0
                 from public.exam_attempt_questions s join public.assessment_questions q on q.id = s.question_id where s.attempt_id = current_setting('test.att2')::uuid),
  'when Hard is short, Intermediate fills the gap and still no Basic is used');
select tests.ok((select pg_get_functiondef('public.start_mock_test_from_mistakes(uuid[], integer)'::regprocedure) ~ 'level <> ''hard'''), 'practising mistakes also leaves Hard questions out');

rollback;
