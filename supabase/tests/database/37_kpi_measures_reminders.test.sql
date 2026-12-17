-- PD-15.5 KPI measures with programme scope, PD-05.6 session reminders
begin;
select set_config('test.root', (select id::text from public.organisations where is_root), false);
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-K', 'KPI programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'KPI course', 1 from public.programmes where code = 'PRG-K';
insert into public.course_sessions (course_id, starts_at, ends_at, capacity) select id, now() + interval '1 day', now() + interval '1 day 2 hours', 5 from public.courses where title = 'KPI course';
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-K'), false);
select set_config('test.s', (select id::text from public.course_sessions limit 1), false);

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.set_kpi_target_scoped('%s', 'members_joined', 5, current_date - 1, current_date + 30, null, '%s')$$, current_setting('test.root'), current_setting('test.prog')), 'a measure that cannot be scoped refuses a programme', '22023');
select tests.lives(format($$select public.set_kpi_target_scoped('%s', 'enrolments_completed', 5, current_date - 1, current_date + 30, null, '%s')$$, current_setting('test.root'), current_setting('test.prog')), 'a programme-scoped target is set');
select tests.lives(format($$select public.set_kpi_target_scoped('%s', 'enrolments_completed', 8, current_date - 1, current_date + 30, null, null)$$, current_setting('test.root')), 'an all-programmes target for the same period coexists');
select tests.lives(format($$select public.set_kpi_target_scoped('%s', 'sessions_attended', 10, current_date - 1, current_date + 30, null, null)$$, current_setting('test.root')), 'the sessions attended measure is accepted');
select tests.ok((select count(*) = 3 from public.kpi_progress()), 'the progress view lists the three targets');
select tests.ok((select actual = 0 from public.kpi_progress() where metric_code = 'enrolments_completed' and programme_name is not null), 'a programme with no completions counts zero');
select tests.lives(format($$select public.set_kpi_target_scoped('%s', 'enrolments_completed', 6, current_date - 1, current_date + 30, null, '%s')$$, current_setting('test.root'), current_setting('test.prog')), 'setting the scoped target again replaces it');
select tests.ok((select count(*) = 1 and bool_and(target_value = 6) from public.kpi_progress() where programme_name is not null), 'only the latest scoped target is active');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_kpi_target_scoped('%s', 'exams_passed', 5, current_date, current_date + 5, null, null)$$, current_setting('test.root')), 'a participant cannot set targets', '42501');
reset role;

-- reminders: two participants book, the manager sends reminders
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.book_session(current_setting('test.s')::uuid);
select tests.throws(format($$select public.send_session_reminders('%s')$$, current_setting('test.s')), 'a participant cannot send reminders', '42501');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select public.book_session(current_setting('test.s')::uuid);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.send_session_reminders(current_setting('test.s')::uuid) = 2, 'a manager reminds both booked participants');
select tests.throws(format($$select public.send_session_reminders('%s')$$, current_setting('test.s')), 'reminders cannot be repeated within 12 hours', '54000');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.notifications where kind = 'session.reminder') = 1, 'each participant receives one reminder');
reset role;
rollback;
