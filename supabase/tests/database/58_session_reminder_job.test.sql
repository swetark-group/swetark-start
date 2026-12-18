-- Phase 76: automatic session reminders (PD-05.8)
begin;
select set_config('test.at', (((now() at time zone 'Asia/Kolkata')::date + 1 + time '10:00') at time zone 'Asia/Kolkata')::text, false);
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-R', 'Reminder programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Reminder course', 1 from public.programmes where code = 'PRG-R';
-- s1 starts tomorrow (India), s2 the day after tomorrow, s3 tomorrow but cancelled
insert into public.course_sessions (course_id, starts_at, ends_at, capacity)
  select id, current_setting('test.at')::timestamptz, current_setting('test.at')::timestamptz + interval '2 hours', 5 from public.courses where title = 'Reminder course';
insert into public.course_sessions (course_id, starts_at, ends_at, capacity)
  select id, current_setting('test.at')::timestamptz + interval '1 day', current_setting('test.at')::timestamptz + interval '1 day 2 hours', 5 from public.courses where title = 'Reminder course';
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-R'), false);
select set_config('test.s1', (select id::text from public.course_sessions order by starts_at limit 1), false);
select set_config('test.s2', (select id::text from public.course_sessions order by starts_at desc limit 1), false);

select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
select public.book_session(current_setting('test.s1')::uuid);
select public.book_session(current_setting('test.s2')::uuid);
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
select public.book_session(current_setting('test.s1')::uuid);
select tests.lives(format($$select public.cancel_booking('%s')$$, (select id::text from public.session_bookings where session_id = current_setting('test.s1')::uuid and participant_id = auth.uid())), 'one person cancels their place');
reset role;

-- the waiting count: for people with automation access only
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.session_reminders_due_count()$$, 'a participant cannot read the count', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.session_reminders_due_count() = 1, 'one session starts tomorrow and has had no reminder');
reset role;

-- the daily run
set role service_role;
select set_config('t.r1', public.session_reminders_run_due()::text, false);
select set_config('t.r2', public.session_reminders_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r1')::jsonb ->> 'sessions')::integer = 1 and (current_setting('t.r1')::jsonb ->> 'people')::integer = 1, 'one session, one person (the cancelled place gets nothing)');
select tests.ok((current_setting('t.r2')::jsonb ->> 'sessions')::integer = 0, 'a second run sends nothing');
select tests.ok((select count(*) = 1 from public.notifications where user_id = tests.user_id('participant@stdp.test') and kind = 'session.reminder'), 'the booked person got the reminder');
select tests.ok((select count(*) = 0 from public.notifications where user_id = tests.user_id('unistudent@stdp.test') and kind = 'session.reminder'), 'the person who cancelled got none');
select tests.ok((select count(*) = 1 and bool_and(sent_by is null and recipients = 1) from public.session_reminders where source = 'automatic' and session_id = current_setting('test.s1')::uuid), 'the run is recorded as automatic with no sender');
select tests.ok((select count(*) = 0 from public.session_reminders where session_id = current_setting('test.s2')::uuid), 'the later session is not reminded yet');

-- a cancelled session is not reminded
update public.course_sessions set starts_at = starts_at - interval '1 day', ends_at = ends_at - interval '1 day' where id = current_setting('test.s2')::uuid;
update public.course_sessions set status = 'cancelled', cancel_reason = 'Synthetic cancellation' where id = current_setting('test.s2')::uuid;
set role service_role;
select set_config('t.r3', public.session_reminders_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r3')::jsonb ->> 'sessions')::integer = 0, 'a cancelled session is not reminded');

-- the manual button still works after an automatic reminder
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.send_session_reminders('%s')$$, current_setting('test.s1')), 'a manual reminder is still allowed after the automatic one');
select tests.throws($$select public.session_reminders_run_due()$$, 'a signed-in person cannot call the daily run', '42501');
reset role;
select tests.ok((select job_key = 'session_reminders' and not enabled from public.background_jobs where job_key = 'session_reminders'), 'the job exists and starts off');
rollback;
