-- Progress from opened chapter PDFs (PD-10.7, proposed)
begin;

select tests.ok((select relrowsecurity from pg_class where oid = 'public.chapter_opens'::regclass), 'opened chapters have row level security');
select tests.ok((select count(*) = 0 from information_schema.role_table_grants where table_name = 'chapter_opens' and grantee in ('anon', 'authenticated')),
                'no direct access to opened chapters');

insert into public.programmes (code, name, status) values ('PRG-STUDY', 'Study progress programme', 'published');
select set_config('test.p', (select id::text from public.programmes where code = 'PRG-STUDY'), false);
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
insert into public.exam_chapters (programme_id, title, sequence, material_path, material_name, material_size)
  values (current_setting('test.p')::uuid, 'One', 1, current_setting('test.p') || '/a/one.pdf', 'one.pdf', 10),
         (current_setting('test.p')::uuid, 'Two', 2, current_setting('test.p') || '/b/two.pdf', 'two.pdf', 10),
         (current_setting('test.p')::uuid, 'Three', 3, current_setting('test.p') || '/c/three.pdf', 'three.pdf', 10),
         (current_setting('test.p')::uuid, 'No PDF', 4, null, null, null);
select set_config('test.c1', (select id::text from public.exam_chapters where programme_id = current_setting('test.p')::uuid and sequence = 1), false);
select set_config('test.c4', (select id::text from public.exam_chapters where programme_id = current_setting('test.p')::uuid and sequence = 4), false);
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  values (current_setting('test.p')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active');

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select chapters_total = 3 and chapters_opened = 0 and percent = 0 and not passed from public.my_study_progress()
                  where enrolment_id in (select id from public.enrolments where programme_id = current_setting('test.p')::uuid)),
                'only chapters with a PDF are counted, and nothing is opened yet');
select tests.lives($$select public.record_chapter_opened(current_setting('test.c1')::uuid)$$, 'an opened chapter is recorded');
select tests.lives($$select public.record_chapter_opened(current_setting('test.c1')::uuid)$$, 'opening it again is harmless');
select tests.ok((select chapters_opened = 1 and percent = 33 from public.my_study_progress()
                  where enrolment_id in (select id from public.enrolments where programme_id = current_setting('test.p')::uuid)),
                'one of three chapters is 33 percent');
select tests.ok((select percent = 33 from public.my_progress() where programme_id = current_setting('test.p')::uuid), 'my progress shows the same number');
select tests.throws($$select public.record_chapter_opened(current_setting('test.c4')::uuid)$$, 'a chapter without a PDF cannot be opened', '42501');
select tests.ok((select count(*) = 0 from public.programme_study_progress(current_setting('test.p')::uuid)), 'a participant does not see the programme list');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.record_chapter_opened(current_setting('test.c1')::uuid)$$, 'only an enrolled person can record an opened chapter', '42501');
select tests.ok((select chapters_opened = 1 and percent = 33 from public.programme_study_progress(current_setting('test.p')::uuid)), 'the administrator sees the progress');
reset role;

-- a Programme Administrator sees it only for an assigned programme
insert into public.membership_roles (membership_id, role_id) values (tests.membership_id('verifier@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('programme_admin'));
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 0 from public.programme_study_progress(current_setting('test.p')::uuid)), 'not before the programme is assigned');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.p')::uuid);
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 1 from public.programme_study_progress(current_setting('test.p')::uuid)), 'the assigned Programme Administrator sees it');
reset role;

-- passing the final exam shows 100 percent
insert into public.assessments (programme_id, title, status, draw_count) values (current_setting('test.p')::uuid, 'Final', 'published', 1);
insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id)
  select a.id, e.id, e.participant_id, e.organisation_id, 80, 'pass', tests.user_id('superadmin@stdp.test')
    from public.assessments a join public.enrolments e on e.programme_id = a.programme_id where a.programme_id = current_setting('test.p')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select passed and percent = 100 from public.my_study_progress()
                  where enrolment_id in (select id from public.enrolments where programme_id = current_setting('test.p')::uuid)),
                'a passed final exam is 100 percent');
reset role;

rollback;
