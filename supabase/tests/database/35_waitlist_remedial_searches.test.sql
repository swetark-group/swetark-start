-- PD-05.5 waiting list, PD-11.2 remedial plans, PD-12.1 saved searches
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-W', 'Waitlist programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Waitlist course', 1 from public.programmes where code = 'PRG-W';
insert into public.course_sessions (course_id, starts_at, ends_at, capacity) select id, now() + interval '1 day', now() + interval '1 day 2 hours', 1 from public.courses where title = 'Waitlist course';
reset role;
insert into public.exam_chapters (programme_id, title, sequence) select id, 'Chapter W', 1 from public.programmes where code = 'PRG-W';
select set_config('test.s', (select id::text from public.course_sessions where capacity = 1), false);
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);

-- two participants enrol and are approved
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment((select id from public.programmes where code = 'PRG-W'));
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select public.request_enrolment((select id from public.programmes where code = 'PRG-W'));
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment(id, true, null) from public.enrolments where status = 'requested';
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_waitlist('%s')$$, current_setting('test.s')), 'no waiting list while seats are free', '23514');
select public.book_session(current_setting('test.s')::uuid);
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.lives(format($$select public.join_waitlist('%s')$$, current_setting('test.s')), 'a participant joins the waiting list of a full session');
select tests.throws(format($$select public.join_waitlist('%s')$$, current_setting('test.s')), 'and cannot join twice', '23505');
select tests.ok((select count(*) from public.session_waitlist) = 1, 'they see their own entry');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.session_waitlist) = 0, 'others do not see it');
select tests.lives($$select public.cancel_booking((select id from public.session_bookings where status = 'booked' limit 1))$$, 'cancelling frees the seat');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.session_bookings where status = 'booked') = 1, 'the waiting participant is booked automatically');
select tests.ok((select status from public.session_waitlist limit 1) = 'promoted', 'and the entry is marked promoted');
select tests.ok((select count(*) from public.notifications where kind = 'session.promoted') = 1, 'and notified');
reset role;

-- remedial plans
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.assign_remedial_plan('%s', tests.user_id('unistudent@stdp.test'), (select id from public.exam_chapters limit 1), null, null)$$, current_setting('test.org')), 'a participant cannot assign plans', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.plan', public.assign_remedial_plan(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), (select id from public.exam_chapters where title = 'Chapter W'), 'Please revisit', current_date + 7)::text, false);
select tests.throws(format($$select public.assign_remedial_plan('%s', tests.user_id('superadmin@stdp.test'), (select id from public.exam_chapters where title = 'Chapter W'), null, null)$$, current_setting('test.org')), 'nobody assigns a plan to themselves', '42501');
select tests.throws(format($$select public.assign_remedial_plan('%s', tests.user_id('participant@stdp.test'), (select id from public.exam_chapters where title = 'Chapter W'), null, current_date - 1)$$, current_setting('test.org')), 'a past due date is refused', '23514');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.remedial_plans) = 1, 'the participant sees their plan');
select tests.lives(format($$select public.complete_remedial_plan('%s')$$, current_setting('test.plan')), 'and marks it done');
select tests.throws(format($$select public.complete_remedial_plan('%s')$$, current_setting('test.plan')), 'it cannot be completed twice', 'P0002');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.remedial_plans) = 0, 'another participant cannot see it');
reset role;

-- saved searches
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.save_search('', null, null, null)$$, 'a search needs a name', '22023');
select tests.lives($$select public.save_search('Remote analyst', 'analyst', 'remote', null)$$, 'a search is saved');
select tests.ok((select count(*) from public.saved_searches where status = 'active') = 1, 'it is listed');
select tests.lives($$select public.delete_saved_search((select id from public.saved_searches limit 1))$$, 'and can be removed');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.saved_searches) = 0, 'saved searches are private');
reset role;
rollback;
