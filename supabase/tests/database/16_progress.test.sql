-- Progress and milestones (M10) — proposed design PD-10
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-PROG', 'Progress programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Prog course 1', 1 from public.programmes where code = 'PRG-PROG';
insert into public.courses (programme_id, title, sequence) select id, 'Prog course 2', 2 from public.programmes where code = 'PRG-PROG';
insert into public.assessments (programme_id, title, pass_mark) select id, 'Prog exam', 50 from public.programmes where code = 'PRG-PROG';
update public.assessments set status = 'published' where title = 'Prog exam';
insert into public.programmes (code, name) values ('PRG-OTHER', 'Other programme');
insert into public.courses (programme_id, title) select id, 'Other course' from public.programmes where code = 'PRG-OTHER';
select tests.lives($$insert into public.programme_milestones (programme_id, title, kind, course_id) select c.programme_id, 'Finished course 1', 'course', c.id from public.courses c where c.title = 'Prog course 1'$$, 'a course milestone');
select tests.lives($$insert into public.programme_milestones (programme_id, title, kind, assessment_id) select programme_id, 'Passed exam', 'assessment', id from public.assessments where title = 'Prog exam'$$, 'an assessment milestone');
select tests.lives($$insert into public.programme_milestones (programme_id, title, kind) select id, 'Site visit done', 'manual' from public.programmes where code = 'PRG-PROG'$$, 'a manual milestone');
select tests.throws($$insert into public.programme_milestones (programme_id, title, kind) select id, 'Bad', 'course' from public.programmes where code = 'PRG-PROG'$$, 'a course milestone needs a course', '23514');
select tests.throws($$insert into public.programme_milestones (programme_id, title, kind, course_id) select p.id, 'Wrong programme', 'course', c.id from public.programmes p, public.courses c where p.code = 'PRG-PROG' and c.title = 'Other course'$$, 'a milestone cannot point at another programme''s course', '23514');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-PROG'))$$, 'the participant enrols');
select tests.throws($$insert into public.programme_milestones (programme_id, title, kind) select id, 'X', 'manual' from public.programmes where code = 'PRG-PROG'$$, 'a participant cannot define milestones', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
select tests.ok((select count(*) from public.programme_progress((select id from public.programmes where code = 'PRG-PROG'))) = 1, 'the administrator sees the cohort progress');
select tests.ok((select percent from public.programme_progress((select id from public.programmes where code = 'PRG-PROG'))) = 0, 'nothing recorded means zero progress');
select tests.lives($$select public.record_course_progress((select id from public.enrolments limit 1), (select id from public.courses where title = 'Prog course 1'), 'completed', null)$$, 'course 1 is completed');
select tests.throws($$select public.record_milestone((select id from public.programme_milestones where title = 'Finished course 1'), (select id from public.enrolments limit 1), null)$$, 'derived milestones cannot be typed in', '23514');
select tests.lives($$select public.record_milestone((select id from public.programme_milestones where title = 'Site visit done'), (select id from public.enrolments limit 1), 'Visited')$$, 'a manual milestone is recorded');
select tests.throws($$select public.record_milestone((select id from public.programme_milestones where title = 'Site visit done'), (select id from public.enrolments limit 1), null)$$, 'and only once', '23505');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select courses_done || '/' || courses_total || ' ' || milestones_reached || '/' || milestones_total || ' ' || percent from public.my_progress()) = '1/2 2/3 33', 'the participant sees counts: 1 of 2 courses, 2 of 3 milestones, 33 percent');
select tests.ok(exists (select 1 from public.notifications where kind = 'milestone.reached'), 'and was told about the milestone');
select tests.throws($$select public.record_milestone((select id from public.programme_milestones where title = 'Site visit done'), (select id from public.enrolments limit 1), null)$$, 'a participant cannot record milestones', '42501');
select tests.ok((select count(*) from public.programme_progress((select id from public.programmes where code = 'PRG-PROG'))) = 0, 'and cannot read cohort progress');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.record_assessment_result((select id from public.assessments where title = 'Prog exam'), (select id from public.enrolments limit 1), 80, null)$$, 'the exam is passed');
select tests.ok((select milestones_reached || '/' || assessments_passed from public.programme_progress((select id from public.programmes where code = 'PRG-PROG'))) = '3/1', 'the assessment milestone is derived automatically');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) from public.programme_progress((select id from public.programmes where code = 'PRG-PROG'))) = 0, 'another organisation''s administrator sees no cohort progress');
reset role;
rollback;
