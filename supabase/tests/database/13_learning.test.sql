-- Professional learning management (PD-05)
begin;
select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values (tests.md_type_id('skill'), 'Learn skill A'), (tests.md_type_id('skill'), 'Learn skill B');
select public.master_data_transition(tests.md_id(n), 'under_review', null) from unnest(array['Learn skill A','Learn skill B']) n;
select tests.throws($$insert into public.programmes (code, name) values ('PRG-ORG', 'Org programme')$$, 'an organisation administrator cannot create programmes', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id(n), 'approved', null) from unnest(array['Learn skill A','Learn skill B']) n;
select tests.lives($$insert into public.programmes (code, name, status, capacity) values ('PRG-DATA', 'Data analytics', 'published', 1)$$, 'a learning manager creates a programme');
select tests.lives($$insert into public.programmes (code, name) values ('PRG-DRAFT', 'Draft programme')$$, 'and a draft');
select tests.lives($$insert into public.courses (programme_id, title, sequence, hours) select id, 'Statistics 101', 1, 20 from public.programmes where code = 'PRG-DATA'$$, 'course 1');
select tests.lives($$insert into public.courses (programme_id, title, sequence, is_practical) select id, 'Capstone project', 2, true from public.programmes where code = 'PRG-DATA'$$, 'course 2 (practical)');
select tests.lives(format($$insert into public.programme_skills (programme_id, skill_id, level) select id, '%s', 3 from public.programmes where code = 'PRG-DATA'$$, tests.md_id('Learn skill A')), 'the programme develops skill A to level 3');
select tests.throws($$insert into public.programme_skills (programme_id, skill_id, level) select id, id, 3 from public.programmes where code = 'PRG-DATA'$$, 'a programme cannot "develop" a non-skill', '23514');
select tests.throws($$update public.programmes set code = 'X' where code = 'PRG-DATA'$$, 'programme codes are permanent', '42501');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.programmes) = 1, 'participants see published programmes only');
select tests.throws($$select public.request_enrolment((select id from public.programmes where code = 'PRG-DRAFT'))$$, 'a draft programme is not open', '23514');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.request_enrolment(gen_random_uuid())$$, 'unknown programme', '23514');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-DATA'))$$, 'a participant requests enrolment');
select tests.throws($$select public.request_enrolment((select id from public.programmes where code = 'PRG-DATA'))$$, 'a second open request is refused', '23505');
select tests.throws($$update public.enrolments set status = 'active'$$, 'enrolment status cannot be changed directly', '42501');
select tests.throws($$select public.decide_enrolment((select id from public.enrolments limit 1), true, null)$$, 'a participant cannot decide enrolments', '42501');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'enrolment.requested'), 'the organisation administrator is notified');
select tests.throws($$select public.decide_enrolment((select id from public.enrolments limit 1), false, 'no')$$, 'a rejection needs a reason', '22023');
select tests.lives($$select public.decide_enrolment((select id from public.enrolments limit 1), true, 'Eligible')$$, 'the administrator approves');
select tests.ok((select status from public.enrolments limit 1) = 'active', 'the enrolment is active');
select tests.throws($$select public.decide_enrolment((select id from public.enrolments limit 1), true, null)$$, 'a decided enrolment cannot be decided again', '23514');
select tests.lives($$select public.record_course_progress((select id from public.enrolments limit 1), (select id from public.courses where title = 'Statistics 101'), 'completed', 'Passed')$$, 'progress is recorded by the administrator');
select tests.lives($$select public.record_course_progress((select id from public.enrolments limit 1), (select id from public.courses where title = 'Statistics 101'), 'in_progress', 'Redo')$$, 'progress can be corrected (audited)');
select tests.throws($$select public.record_course_progress((select id from public.enrolments limit 1), gen_random_uuid(), 'completed', null)$$, 'a course outside the programme is refused', '23514');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.course_progress) = 1, 'the participant sees their own progress');
select tests.throws($$select public.record_course_progress((select id from public.enrolments limit 1), (select id from public.courses limit 1), 'completed', null)$$, 'a participant cannot record their own progress', '42501');
select tests.ok(exists (select 1 from public.notifications where kind = 'enrolment.decided'), 'the participant is told the decision');
reset role;

-- capacity (1): a second person is refused on approval.
-- unistudent also belongs to the university; end that membership so the participant organisation is deterministic
update public.organisation_memberships set status = 'ended'
 where user_id = tests.user_id('unistudent@stdp.test') and organisation_id <> tests.org_id('STDP-PARTICIPANTS');
select tests.authenticate_as('unistudent@stdp.test');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-DATA'))$$, 'a second participant requests');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.decide_enrolment((select id from public.enrolments where participant_id = tests.user_id('unistudent@stdp.test')), true, null)$$, 'the programme is full at capacity', '23514');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) from public.enrolments) = 0, 'an administrator of another organisation sees no enrolments');
reset role;

-- withdrawal frees the seat, keeps history; suggestions
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.withdraw_enrolment((select id from public.enrolments limit 1))$$, 'the participant withdraws');
select tests.ok((select status from public.enrolments limit 1) = 'withdrawn', 'the enrolment is kept as withdrawn');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$insert into public.competency_frameworks (code, name, status) values ('FW-L', 'Learn FW', 'active')$$), 'a framework');
select tests.lives(format($$insert into public.competency_requirements (framework_id, skill_id, required_level) select id, '%s', 3 from public.competency_frameworks where code = 'FW-L'$$, tests.md_id('Learn skill A')), 'needs skill A level 3');
select tests.lives(format($$insert into public.competency_requirements (framework_id, skill_id, required_level) select id, '%s', 2 from public.competency_frameworks where code = 'FW-L'$$, tests.md_id('Learn skill B')), 'and skill B level 2');
reset role;
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select string_agg(programme_name || ':' || skills_covered, ',') from public.programme_suggestions((select id from public.competency_frameworks where code = 'FW-L'))) = 'Data analytics:1',
  'suggestions list published programmes covering missing skills');
reset role;
rollback;
