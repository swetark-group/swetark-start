-- M05 sessions and pathways — proposed designs PD-05.2, PD-05.3
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-A', 'Programme A', 'published'), ('PRG-B', 'Programme B', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Course A1', 1 from public.programmes where code = 'PRG-A';
select tests.lives($$insert into public.course_sessions (course_id, starts_at, ends_at, mode, location) select id, now() + interval '1 day', now() + interval '1 day 2 hours', 'online', 'Video call' from public.courses where title = 'Course A1'$$, 'a session is scheduled');
select tests.throws($$insert into public.course_sessions (course_id, starts_at, ends_at) select id, now() + interval '2 days', now() + interval '1 day' from public.courses where title = 'Course A1'$$, 'a session cannot end before it starts', '23514');
select tests.throws($$insert into public.course_sessions (course_id, starts_at, ends_at, facilitator_id) select id, now() + interval '2 days', now() + interval '2 days 1 hour', (select id from public.profiles limit 1) from public.courses where title = 'Course A1'$$, 'a facilitator must be faculty', '23514');
select tests.throws($$update public.course_sessions set status = 'cancelled' where true$$, 'cancelling needs a reason', '23514');
select tests.lives($$update public.course_sessions set status = 'cancelled', cancel_reason = 'Room unavailable' where true$$, 'a session is cancelled with a reason');
select tests.throws($$delete from public.course_sessions$$, 'sessions cannot be deleted', '42501');
select tests.lives($$insert into public.learning_pathways (code, name) values ('PATH-1', 'Foundation to Practice')$$, 'a pathway is created');
select tests.lives($$insert into public.pathway_steps (pathway_id, programme_id, sequence) select (select id from public.learning_pathways where code = 'PATH-1'), id, case code when 'PRG-A' then 1 else 2 end from public.programmes where code in ('PRG-A', 'PRG-B')$$, 'two steps are added');
select tests.throws($$insert into public.pathway_steps (pathway_id, programme_id, sequence) select (select id from public.learning_pathways where code = 'PATH-1'), id, 3 from public.programmes where code = 'PRG-A'$$, 'a programme appears once per pathway', '23505');
select tests.throws($$insert into public.pathway_steps (pathway_id, programme_id, sequence) select (select id from public.learning_pathways where code = 'PATH-1'), (select id from public.programmes where code = 'PRG-B'), 2$$, 'a sequence number is used once', '23505');
update public.learning_pathways set status = 'published' where code = 'PATH-1';
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.my_pathways()) = 2, 'a participant sees both steps of a published pathway');
select tests.ok((select is_next from public.my_pathways() where step_no = 1), 'the first step is next');
select tests.ok((select step_state from public.my_pathways() where step_no = 1) = 'not_started', 'nothing started yet');
select tests.throws($$insert into public.course_sessions (course_id, starts_at, ends_at) select id, now(), now() + interval '1 hour' from public.courses limit 1$$, 'a participant cannot schedule sessions', '42501');
select tests.throws($$insert into public.learning_pathways (code, name) values ('PATH-X', 'Nope')$$, 'a participant cannot create pathways', '42501');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-A'))$$, 'the participant enrols in step 1');
select tests.ok((select step_state from public.my_pathways() where step_no = 1) = 'requested', 'step 1 shows as requested');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;
update public.enrolments set status = 'completed', completed_at = now();
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select step_state from public.my_pathways() where step_no = 1) = 'completed', 'step 1 shows as completed');
select tests.ok((select is_next from public.my_pathways() where step_no = 2), 'step 2 becomes next');
reset role;

-- draft pathways stay hidden from participants
select tests.authenticate_as('superadmin@stdp.test');
insert into public.learning_pathways (code, name) values ('PATH-D', 'Draft one');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.learning_pathways where code = 'PATH-D') = 0, 'draft pathways are hidden from participants');
reset role;
rollback;
