-- Deleting a course (programme). Tests for 20270138000100_delete_programme.sql
begin;

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('DEL-EMPTY', 'Course with no students', 'published'), ('DEL-USED', 'Course with a student', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Module one', 1 from public.programmes where code in ('DEL-EMPTY', 'DEL-USED');
reset role;
insert into public.exam_chapters (programme_id, title, sequence) select id, 'Chapter one', 1 from public.programmes where code = 'DEL-EMPTY';
select set_config('t.empty', (select id::text from public.programmes where code = 'DEL-EMPTY'), false);
select set_config('t.used', (select id::text from public.programmes where code = 'DEL-USED'), false);

-- a student enrols in the second course
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('t.used')), 'a participant enrols in DEL-USED');
select tests.throws(format($$select public.delete_programme('%s')$$, current_setting('t.empty')), 'a participant cannot delete a course', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.delete_programme('%s')$$, current_setting('t.used')), 'a course with an enrolment cannot be deleted', '23514');
select tests.ok((select count(*) = 1 from public.programmes where code = 'DEL-USED') and (select count(*) = 1 from public.enrolments where programme_id = current_setting('t.used')::uuid),
  'and nothing was removed');
reset role;
insert into public.course_sessions (course_id, starts_at, ends_at, mode, location)
  select id, now() + interval '1 day', now() + interval '1 day 2 hours', 'online', 'Video call' from public.courses where programme_id = current_setting('t.empty')::uuid;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.delete_programme('%s')$$, current_setting('t.empty')), 'a course with a session is refused with a clear message, not an array error', '23514');
select tests.ok((select count(*) = 1 from public.programmes where code = 'DEL-EMPTY'), 'and it is still there');
reset role;
delete from public.course_sessions where course_id in (select id from public.courses where programme_id = current_setting('t.empty')::uuid);
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.delete_programme(gen_random_uuid())$$, 'an unknown course is refused', 'P0002');
select tests.lives(format($$select public.delete_programme('%s')$$, current_setting('t.empty')), 'a course with no student records is deleted');
select tests.ok((select count(*) = 0 from public.programmes where code = 'DEL-EMPTY'), 'the course is gone');
reset role;
select tests.ok((select count(*) = 0 from public.courses where programme_id = current_setting('t.empty')::uuid)
            and (select count(*) = 0 from public.exam_chapters where programme_id = current_setting('t.empty')::uuid), 'its modules and chapters are gone too');
select tests.ok((select count(*) >= 1 from public.audit_events where table_name = 'programmes' and action = 'DELETE'), 'the delete is in the audit trail');

rollback;
