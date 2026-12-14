-- M11 weak chapters (PD-11.1) and KPI scorecards (PD-15.3)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-ADA', 'Adaptive programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-ADA'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Easy');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Hard');
select set_config('test.easy', (select id::text from public.exam_chapters where title = 'Easy'), false),
       set_config('test.hard', (select id::text from public.exam_chapters where title = 'Hard'), false);
select public.import_chapter_questions(current_setting('test.easy')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'E ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 6) n));
select public.import_chapter_questions(current_setting('test.hard')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'H ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 6) n));
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 12, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);
reset role;

select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment(id, true, null) from public.enrolments where programme_id = current_setting('test.prog')::uuid;
reset role;

-- the participant answers every Easy question correctly and every Hard question wrongly
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.save_exam_answer(current_setting('test.att')::uuid, p.question_id, p.option_id)
  from public.exam_paper(current_setting('test.att')::uuid) p
 where p.option_sequence = case when p.prompt like 'E %' then 1 else 2 end;
select public.submit_exam(current_setting('test.att')::uuid);
select tests.ok((select percent = 100 and answered = 6 from public.exam_chapter_breakdown(current_setting('test.att')::uuid) where chapter_title = 'Easy'), 'the breakdown shows Easy at 100%');
select tests.ok((select percent = 0 from public.exam_chapter_breakdown(current_setting('test.att')::uuid) where chapter_title = 'Hard'), 'and Hard at 0%');
select tests.ok((select is_weak from public.my_weak_chapters() where chapter_title = 'Hard'), 'Hard is flagged as a weak chapter');
select tests.ok((select not is_weak from public.my_weak_chapters() where chapter_title = 'Easy'), 'Easy is not');
reset role;
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) from public.my_weak_chapters() where chapter_title = 'Hard') = 0, 'another person does not see those results');
select tests.throws(format($$select * from public.exam_chapter_breakdown('%s')$$, current_setting('test.att')), 'nor the breakdown of an attempt that is not theirs', '42501');
reset role;

-- KPI targets
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.root', (select id::text from public.organisations where is_root), false);
select tests.throws(format($$select public.set_kpi_target('%s', 'bogus', 5, current_date, current_date + 30, null)$$, current_setting('test.root')), 'an unknown measure is refused', '22023');
select tests.lives(format($$select public.set_kpi_target('%s', 'exams_passed', 10, current_date - 1, current_date + 30, 'Q1')$$, current_setting('test.root')), 'an administrator sets a target');
select tests.lives(format($$select public.set_kpi_target('%s', 'exams_passed', 20, current_date - 1, current_date + 30, 'Q1 revised')$$, current_setting('test.root')), 'setting it again replaces the earlier target');
select tests.ok((select count(*) = 1 and bool_and(target_value = 20) from public.kpi_scorecard() where metric_code = 'exams_passed'), 'the scorecard shows only the latest target');
select tests.ok((select actual >= 0 and percent = round(actual * 100.0 / target_value, 1) from public.kpi_scorecard() where metric_code = 'exams_passed'), 'actual and percent are computed from records');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_kpi_target('%s', 'exams_passed', 5, current_date, current_date + 1, null)$$, current_setting('test.root')), 'a participant cannot set targets', '42501');
select tests.throws($$select * from public.kpi_scorecard()$$, 'nor read the scorecard', '42501');
reset role;
rollback;
