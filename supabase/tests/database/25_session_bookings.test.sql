-- M05 session booking and attendance — proposed design PD-05.4
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-S', 'Session programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Session course', 1 from public.programmes where code = 'PRG-S';
insert into public.course_sessions (course_id, starts_at, ends_at, capacity) select id, now() + interval '1 day', now() + interval '1 day 2 hours', 1 from public.courses where title = 'Session course';
insert into public.course_sessions (course_id, starts_at, ends_at) select id, now() + interval '2 days', now() + interval '2 days 1 hour' from public.courses where title = 'Session course';
reset role;
select set_config('test.s1', (select id::text from public.course_sessions where capacity = 1), false);
select set_config('test.s2', (select id::text from public.course_sessions where capacity is null), false);

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.book_session(current_setting('test.s1')::uuid)$$, 'no booking without an active enrolment', '42501');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-S'))$$, 'the participant enrols');
select tests.throws($$select public.book_session(current_setting('test.s1')::uuid)$$, 'a requested (not active) enrolment is not enough', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.book_session(current_setting('test.s1')::uuid) is not null, 'an enrolled participant books a session');
select tests.throws($$select public.book_session(current_setting('test.s1')::uuid)$$, 'a session cannot be booked twice', '23505');
select tests.ok((select booked from public.session_seats() where session_id = current_setting('test.s1')::uuid) = 1, 'seat count is visible');
select tests.throws($$insert into public.session_bookings (session_id, participant_id, enrolment_id, organisation_id) select current_setting('test.s2')::uuid, auth.uid(), id, organisation_id from public.enrolments limit 1$$, 'direct inserts are refused', '42501');
reset role;

-- capacity: a second participant enrolled in the same programme finds the session full
select tests.authenticate_as('unistudent@stdp.test');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-S'))$$, 'a second person enrols');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.decide_enrolment((select id from public.enrolments where status = 'requested' limit 1), true, null)$$, 'an administrator approves');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws($$select public.book_session(current_setting('test.s1')::uuid)$$, 'a full session refuses further bookings', '54000');
select tests.ok((select count(*) from public.session_bookings) = 0, 'a participant sees only their own bookings');
reset role;

-- cancelling frees the seat
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.cancel_booking((select id from public.session_bookings limit 1))$$, 'a booking is cancelled before the session');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok(public.book_session(current_setting('test.s1')::uuid) is not null, 'the freed seat can be booked');
reset role;

-- attendance
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws($$select public.mark_attendance((select id from public.session_bookings limit 1), true)$$, 'a participant cannot mark attendance', '42501');
reset role;
update public.course_sessions set starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour' where capacity = 1;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.mark_attendance((select id from public.session_bookings where status = 'booked' limit 1), true)$$, 'an enrolment manager marks attendance after the start');
select tests.ok((select attendance::text from public.session_bookings where status = 'booked') = 'present', 'attendance is recorded');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws($$select public.book_session(current_setting('test.s1')::uuid)$$, 'a session that has started cannot be booked', '23514');
select tests.throws($$select public.cancel_booking((select id from public.session_bookings where status = 'booked' limit 1))$$, 'a booking cannot be cancelled after the start', '23514');
reset role;
rollback;
