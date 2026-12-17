-- Phase 53: profile approval before enrolment, and an automatic certificate on passing the final exam (proposed PD-13.9, PD-09.4)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-CERT', 'Auto certificate course', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-CERT'), false);
select public.create_exam_chapter(current_setting('test.prog')::uuid, 'Whole course');
select set_config('test.ch', (select id::text from public.exam_chapters where title = 'Whole course'), false);
select public.import_chapter_questions(current_setting('test.ch')::uuid,
  (select jsonb_agg(jsonb_build_object('prompt', 'Q ' || n, 'options', jsonb_build_array(jsonb_build_object('text', 'right', 'correct', true), jsonb_build_object('text', 'wrong')))) from generate_series(1, 10) n));
select public.set_final_exam_settings(current_setting('test.prog')::uuid, 10, null, 50);
select set_config('test.a', (select id::text from public.assessments where programme_id = current_setting('test.prog')::uuid), false);
reset role;

-- a new sign-up is pending
reset role;
update public.profiles set approval_status = 'pending', approval_decided_at = null where id = tests.user_id('participant@stdp.test');
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.request_enrolment(current_setting('test.prog')::uuid)$$, 'a pending profile cannot enrol', '42501');
select tests.throws($$select public.review_profile(tests.user_id('participant@stdp.test'), true, null)$$, 'a person cannot approve their own profile', '42501');
select tests.throws($$update public.profiles set approval_status = 'approved' where id = tests.user_id('participant@stdp.test')$$, 'the approval column cannot be written directly', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select public.review_profile(tests.user_id('participant@stdp.test'), true, null)$$, 'a person without the role-assign permission cannot review', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) from public.list_profile_approvals('pending') where user_id = tests.user_id('participant@stdp.test')) = 1, 'the pending person is listed for the administrator');
select tests.throws($$select public.review_profile(tests.user_id('participant@stdp.test'), false, null)$$, 'a rejection needs a reason', '22023');
select tests.lives($$select public.review_profile(tests.user_id('participant@stdp.test'), false, 'ID not clear')$$, 'a profile can be rejected with a reason');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.request_enrolment(current_setting('test.prog')::uuid)$$, 'a rejected profile cannot enrol', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.review_profile(tests.user_id('participant@stdp.test'), true, null)$$, 'the profile is approved');
select tests.ok((select approval_status = 'approved' and approval_decided_by is not null from public.profiles where id = tests.user_id('participant@stdp.test')), 'the decision is recorded');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.request_enrolment(current_setting('test.prog')::uuid)$$, 'an approved profile can enrol');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
reset role;

-- a failed final exam issues nothing
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att1', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
select public.submit_exam(current_setting('test.att1')::uuid);
reset role;
select tests.ok((select count(*) from public.certificates where programme_id = current_setting('test.prog')::uuid) = 0, 'failing the final exam issues no certificate');

-- passing it issues the certificate at once, with no administrator step
reset role;
-- three days pass since the first attempt (the rule asks for a 2-day gap between attempts)
update public.exam_attempts set started_at = started_at - interval '3 days', submitted_at = submitted_at - interval '3 days' where id = current_setting('test.att1')::uuid;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.att2', (select id::text from public.start_exam(current_setting('test.a')::uuid)), false);
reset role;
insert into public.exam_answers (attempt_id, question_id, option_id)
select s.attempt_id, s.question_id, o.id
  from public.exam_attempt_questions s join public.assessment_options o on o.question_id = s.question_id and o.is_correct
 where s.attempt_id = current_setting('test.att2')::uuid;
select tests.authenticate_as('participant@stdp.test');
select public.submit_exam(current_setting('test.att2')::uuid);
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'issued' and participant_id = tests.user_id('participant@stdp.test')) from public.certificates where programme_id = current_setting('test.prog')::uuid), 'passing the final exam issues one certificate automatically');
select tests.ok((select status = 'completed' from public.enrolments where programme_id = current_setting('test.prog')::uuid and participant_id = tests.user_id('participant@stdp.test')), 'the enrolment is marked completed');
select tests.ok((select count(*) from public.notifications where user_id = tests.user_id('participant@stdp.test') and kind = 'certificate.issued') = 1, 'the participant is notified');
rollback;
