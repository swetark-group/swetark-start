-- Phase 74: student status renewal (PD-13.13) and background jobs / ID card removal (PD-16.1)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);

-- first request, approved by an administrator: status lasts 12 months
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$insert into storage.objects (bucket_id, name, owner) values ('student-ids', '%s/001-id.png', auth.uid())$$, current_setting('test.me')), 'the first ID card is uploaded');
select tests.lives(format($$select public.request_student_status('Synthetic University', 'BSc', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'the first request');
select set_config('test.req1', (select id::text from public.student_requests order by created_at limit 1), false);
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req1')), 'approved');
reset role;
select tests.ok(private.is_student(tests.user_id('participant@stdp.test')), 'now a student');
select tests.ok((select private.student_valid_until(tests.user_id('participant@stdp.test')) between now() + interval '11 months 28 days' and now() + interval '12 months 2 days'), 'the status lasts 12 months');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select is_student and not can_renew and valid_until > now() + interval '11 months' from public.my_student_status()), 'my_student_status: a student with a year left cannot renew yet');
select tests.throws(format($$select public.request_student_status('Synthetic University', 'BSc', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'and cannot ask again yet', '23505');
reset role;

-- in the last 30 days they may renew with a new card; approval moves the end date forward and keeps one Student role
update public.membership_roles mr set effective_to = now() + interval '20 days'
  from public.roles r, public.organisation_memberships m
 where r.id = mr.role_id and r.code = 'student' and mr.membership_id = m.id and m.user_id = tests.user_id('participant@stdp.test');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select can_renew from public.my_student_status()), 'with 20 days left they can renew');
select tests.lives(format($$insert into storage.objects (bucket_id, name, owner) values ('student-ids', '%s/002-id.png', auth.uid())$$, current_setting('test.me')), 'a new ID card is uploaded');
select tests.lives(format($$select public.request_student_status('Synthetic University', 'BSc year 2', '%s/002-id.png', 'id2.png', 1000)$$, current_setting('test.me')), 'a renewal request is accepted');
select set_config('test.req2', (select id::text from public.student_requests where status = 'pending'), false);
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req2')), 'the renewal is approved');
reset role;
select tests.ok((select private.student_valid_until(tests.user_id('participant@stdp.test')) > now() + interval '11 months 28 days'), 'the end date moved forward by a year');
select tests.ok((select count(*) = 1 from public.membership_roles mr join public.roles r on r.id = mr.role_id and r.code = 'student' join public.organisation_memberships m on m.id = mr.membership_id where m.user_id = tests.user_id('participant@stdp.test') and mr.status = 'active'), 'still one Student role, not two');

-- after the end date the person is no longer a student and may ask again
update public.membership_roles mr set effective_from = now() - interval '400 days', effective_to = now() - interval '1 day'
  from public.roles r, public.organisation_memberships m
 where r.id = mr.role_id and r.code = 'student' and mr.membership_id = m.id and m.user_id = tests.user_id('participant@stdp.test');
select tests.ok(not private.is_student(tests.user_id('participant@stdp.test')), 'after the end date they are no longer a student');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select not is_student and can_renew from public.my_student_status()), 'and can ask again');
reset role;

-- the expiry notice: once, for a status ending within 30 days
update public.membership_roles mr set effective_from = now() - interval '300 days', effective_to = now() + interval '10 days'
  from public.roles r, public.organisation_memberships m
 where r.id = mr.role_id and r.code = 'student' and mr.membership_id = m.id and m.user_id = tests.user_id('participant@stdp.test');
set role service_role;
select set_config('t.n1', public.student_status_expiry_notices()::text, false);
select set_config('t.n2', public.student_status_expiry_notices()::text, false);
reset role;
select tests.ok(current_setting('t.n1') = '1', 'one student is told their status is ending');
select tests.ok(current_setting('t.n2') = '0', 'and not told twice');
select tests.ok((select count(*) = 1 from public.notifications where user_id = tests.user_id('participant@stdp.test') and kind = 'student.expiring'), 'the notice exists');

-- ID card removal: only decided requests older than 6 months
select tests.ok((select count(*) = 0 from public.student_requests where id_card_path is not null and id_card_removed_at is null and decided_at < now() - interval '6 months'), 'nothing is old enough yet');
update public.student_requests set decided_at = now() - interval '7 months' where id = current_setting('test.req1')::uuid;
update public.student_requests set decided_at = now() - interval '2 months' where id = current_setting('test.req2')::uuid;
set role service_role;
select set_config('t.due1', (select count(*) || ':' || coalesce(bool_and(request_id = current_setting('test.req1')::uuid)::text, '') from public.student_id_cards_due(100)), false);
select set_config('t.rm', public.student_id_cards_mark_removed(array[current_setting('test.req1')::uuid, current_setting('test.req2')::uuid])::text, false);
select set_config('t.due2', (select count(*)::text from public.student_id_cards_due(100)), false);
reset role;
select tests.ok(current_setting('t.due1') = '1:true', 'only the 7-month-old decision is due; the 2-month-old one is not');
select tests.ok(current_setting('t.rm') = '1', 'only the due one is marked removed');
select tests.ok(current_setting('t.due2') = '0', 'nothing is left to remove');
select tests.ok((select id_card_path is null and id_card_removed_at is not null and status = 'approved' and id_card_name is not null from public.student_requests where id = current_setting('test.req1')::uuid), 'the photo link is gone, the decision and file name stay');
select tests.ok((select id_card_path is not null and id_card_removed_at is null from public.student_requests where id = current_setting('test.req2')::uuid), 'the newer card is untouched');

-- a pending request is never removed, however old
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$insert into storage.objects (bucket_id, name, owner) values ('student-ids', '%s/003-id.png', auth.uid())$$, current_setting('test.me')), 'another card uploaded');
select tests.lives(format($$select public.request_student_status('Synthetic University', 'MSc', '%s/003-id.png', 'id3.png', 1000)$$, current_setting('test.me')), 'a new pending request');
reset role;
update public.student_requests set created_at = now() - interval '9 months' where status = 'pending';
set role service_role;
select set_config('t.pend', (select count(*)::text from public.student_id_cards_due(100) d join public.student_requests r on r.id = d.request_id where r.status = 'pending'), false);
reset role;
select tests.ok(current_setting('t.pend') = '0', 'a pending request is never due');

-- nobody signed in can call the job helpers
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select * from public.student_id_cards_due(10)$$, 'not even a Super Administrator can call the helper directly', '42501');
select tests.throws($$select public.student_id_cards_mark_removed(array[gen_random_uuid()])$$, 'nor the removal helper', '42501');
select tests.throws($$select public.background_cron_check('abcdefghijklmnopqrstuvwxyz')$$, 'nor the secret check', '42501');
reset role;

-- switches and log
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 2 and bool_and(not enabled) from public.background_jobs where job_key in ('student_id_card_cleanup', 'student_status_expiry_notice')), 'both jobs start switched off');
select tests.lives($$select public.set_background_job_enabled('student_id_card_cleanup', true)$$, 'a Super Administrator switches a job on');
select tests.throws($$select public.set_background_job_enabled('nope', true)$$, 'an unknown job is refused', 'P0002');
select tests.ok((select public.student_id_cards_due_count() >= 0), 'the waiting count can be read');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.set_background_job_enabled('student_id_card_cleanup', false)$$, 'an organisation administrator cannot switch jobs', '42501');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from public.background_jobs), 'a participant sees no jobs');
select tests.ok((select count(*) = 0 from public.background_job_runs), 'and no run log');
select tests.throws($$select public.set_background_job_enabled('student_id_card_cleanup', false)$$, 'and cannot switch them', '42501');
select tests.throws($$select public.student_id_cards_due_count()$$, 'or read the waiting count', '42501');
reset role;
set role service_role;
select set_config('t.en', public.background_job_enabled('student_id_card_cleanup')::text, false);
select public.background_job_record('student_id_card_cleanup', 'ok', 3, 'Removed 3 ID card photos', 'schedule', null);
reset role;
select tests.ok(current_setting('t.en') = 'true', 'the run sees the switch is on');
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(processed = 3 and trigger = 'schedule') from public.background_job_runs), 'the run is in the log');
select tests.ok((select last_status = 'ok' and last_run_at is not null from public.background_jobs where job_key = 'student_id_card_cleanup'), 'and on the job');
reset role;
rollback;
