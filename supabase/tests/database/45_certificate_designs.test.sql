-- Phase 54: certificate designs, a default, and one per course (proposed PD-09.7)
begin;
select tests.ok((select count(*) = 1 and bool_and(is_default and status = 'active') from public.certificate_designs where is_default), 'the supplied design is the default');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-DES', 'Design course', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-DES'), false);
select set_config('test.def', (select id::text from public.certificate_designs where is_default), false);
select tests.throws($$select public.save_certificate_design(null, 'Bad', null, 'builtin/royal-prestige.webp', 1000, 700, '{"name":{"x":50,"y":50,"size":3}}'::jsonb)$$, 'a layout without course and date is refused', '22023');
select tests.throws($$select public.save_certificate_design(null, 'Bad', null, 'builtin/royal-prestige.webp', 1000, 700, '{"name":{"x":50,"y":50,"size":3},"course":{"x":50,"y":60,"size":3},"date":{"x":20,"y":80,"size":2}}'::jsonb)$$, 'a built-in picture cannot be claimed by a new design', '22023');
select tests.throws($$select public.save_certificate_design(null, 'Bad', null, 'nothing/uploaded.png', 1000, 700, '{"name":{"x":50,"y":50,"size":3},"course":{"x":50,"y":60,"size":3},"date":{"x":20,"y":80,"size":2}}'::jsonb)$$, 'a picture that was never uploaded is refused', '23514');
reset role;
insert into storage.objects (bucket_id, name, owner) values ('certificate-designs', 'test/second.png', tests.user_id('superadmin@stdp.test'));
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.second', (select id::text from public.save_certificate_design(null, 'Second design', 'Blue', 'test/second.png', 1600, 1131,
  '{"name":{"x":50,"y":50,"size":3,"color":"#112233"},"course":{"x":50,"y":60,"size":3},"date":{"x":20,"y":80,"size":2}}'::jsonb)), false);
select tests.ok((select count(*) from public.certificate_designs) = 2, 'a second design is saved');
select tests.lives($$select public.set_programme_certificate_design(current_setting('test.prog')::uuid, current_setting('test.second')::uuid)$$, 'a course is given its own design');
select tests.throws($$select public.retire_certificate_design(current_setting('test.second')::uuid)$$, 'a design used by a course cannot be retired', '23514');
select tests.throws($$select public.retire_certificate_design(current_setting('test.def')::uuid)$$, 'the default cannot be retired', '23514');
reset role;

-- a participant who passes the final exam sees the design of the course
select tests.authenticate_as('superadmin@stdp.test');
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Whole course');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Whole course'), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 10) n));
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 10, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment(id, true, null) from public.enrolments where programme_id = current_setting('test.prog')::uuid;
reset role;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
reset role;
insert into public.exam_answers (attempt_id, question_id, option_id)
select s.attempt_id, s.question_id, o.id from public.exam_attempt_questions s join public.assessment_options o on o.question_id = s.question_id and o.is_correct
 where s.attempt_id = current_setting('test.att')::uuid;
select tests.authenticate_as('participant@stdp.test');
select public.submit_exam(current_setting('test.att')::uuid);
select tests.ok((select id = current_setting('test.second')::uuid from public.certificate_design_for_programme(current_setting('test.prog')::uuid)), 'the holder gets the course design');
select tests.throws($$select public.save_certificate_design(null, 'Mine', null, 'test/second.png', 1000, 700, '{"name":{"x":50,"y":50,"size":3},"course":{"x":50,"y":60,"size":3},"date":{"x":20,"y":80,"size":2}}'::jsonb)$$, 'a participant cannot save designs', '42501');
select tests.throws($$select public.set_default_certificate_design(current_setting('test.second')::uuid)$$, 'a participant cannot change the default', '42501');
select tests.throws($$select public.certificate_design_for_programme(gen_random_uuid())$$, 'a design is not readable for a course the person holds no certificate for', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select public.set_programme_certificate_design(current_setting('test.prog')::uuid, null);
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select id = current_setting('test.def')::uuid from public.certificate_design_for_programme(current_setting('test.prog')::uuid)), 'without its own design a course uses the default');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.set_default_certificate_design(current_setting('test.second')::uuid);
select tests.ok((select count(*) = 1 and bool_and(id = current_setting('test.second')::uuid) from public.certificate_designs where is_default), 'the default can be switched');
select tests.lives($$select public.retire_certificate_design(current_setting('test.def')::uuid)$$, 'the old design can be retired once it is not the default');
rollback;
