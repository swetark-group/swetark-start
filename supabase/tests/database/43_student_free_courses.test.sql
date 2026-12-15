-- Phase 50: courses free for students (PD-13.8)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_students) values ('PRG-FREE', 'Free for students', 'published', true), ('PRG-PAID', 'Paid for all', 'published', false);
reset role;
select set_config('test.free', (select id::text from public.programmes where code = 'PRG-FREE'), false);
select set_config('test.paid', (select id::text from public.programmes where code = 'PRG-PAID'), false);
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1800)$$, current_setting('test.org'), current_setting('test.free')), 'a fee is set on the free-for-students course');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 900)$$, current_setting('test.org'), current_setting('test.paid')), 'a fee is set on the paid course');
reset role;

-- a person who is not a student pays the fee, even on the free-for-students course
select tests.ok(not private.is_student(tests.user_id('participant@stdp.test')), 'the participant is not a student yet');
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.free')), 'enrolment in the free course');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.decide_enrolment((select id from public.enrolments where programme_id = '%s'), true, 'ok')$$, current_setting('test.free')), 'approved');
reset role;
select tests.ok((select count(*) = 1 and bool_and(l.unit_amount = 1800) from public.invoices i join public.invoice_lines l on l.invoice_id = i.id where i.enrolment_id = (select id from public.enrolments where programme_id = current_setting('test.free')::uuid)), 'a non-student is invoiced the full fee');

-- asking for student status: institution, course and an uploaded ID card
select tests.authenticate_as('participant@stdp.test');
select set_config('test.me', auth.uid()::text, false);
select tests.throws(format($$select public.request_student_status(' ', 'BSc', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'the institution is required', '22023');
select tests.throws(format($$select public.request_student_status('Synthetic University', ' ', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'the course is required', '22023');
select tests.throws(format($$select public.request_student_status('Synthetic University', 'BSc', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'a file that was never uploaded is refused', 'P0002');
select tests.throws(format($$insert into storage.objects (bucket_id, name, owner) values ('student-ids', '%s/evil.png', auth.uid())$$, current_setting('test.org')), 'nobody uploads into another person''s folder', '42501');
select tests.lives(format($$insert into storage.objects (bucket_id, name, owner) values ('student-ids', '%s/001-id.png', auth.uid())$$, current_setting('test.me')), 'the participant uploads their ID card to their own folder');
select tests.throws(format($$select public.request_student_status('Synthetic University', 'BSc', '%s/other/001-id.png', 'id.png', 1000)$$, gen_random_uuid()), 'a file under another account is refused', '23514');
select tests.lives(format($$select public.request_student_status('Synthetic University', 'BSc Physics', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'the participant asks for student status');
select tests.throws(format($$select public.request_student_status('Synthetic University', 'BSc', '%s/001-id.png', 'id.png', 1000)$$, current_setting('test.me')), 'a second pending request is refused', '23505');
select tests.ok((select count(*) = 1 and bool_and(status = 'pending' and course = 'BSc Physics') from public.student_requests), 'they see their own pending request');
select tests.ok((select count(*) = 1 from storage.objects where bucket_id = 'student-ids'), 'and can read their own ID card');
select set_config('test.req', (select id::text from public.student_requests limit 1), false);
select tests.throws(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req')), 'nobody approves themselves', '42501');
reset role;
select tests.ok(not private.is_student(tests.user_id('participant@stdp.test')), 'still not a student: asking changes nothing');

-- someone else cannot read it, and a rejection needs a reason
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) = 0 from public.student_requests), 'another person cannot see the request');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'student-ids'), 'and cannot read the ID card');
select tests.throws(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req')), 'and cannot review it', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 1 from public.student_requests), 'an administrator sees the request');
select tests.ok((select count(*) = 1 from storage.objects where bucket_id = 'student-ids'), 'and can read the ID card to check it');
select tests.throws(format($$select public.review_student_request('%s', false, '')$$, current_setting('test.req')), 'a rejection needs a reason', '22023');
select tests.lives(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req')), 'the administrator approves');
select tests.throws(format($$select public.review_student_request('%s', true, null)$$, current_setting('test.req')), 'a decided request cannot be decided again', '23514');
reset role;
select tests.ok(private.is_student(tests.user_id('participant@stdp.test')), 'the participant now holds the Student role');
select tests.ok((select count(*) = 1 from public.notifications where user_id = tests.user_id('participant@stdp.test') and kind = 'student.approved'), 'and is told');

-- an approved student: free course invoiced at 0, paid course still at the fee, already-drafted invoices unchanged
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.paid')), 'enrolment in the paid course');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.decide_enrolment((select id from public.enrolments where programme_id = '%s'), true, 'ok')$$, current_setting('test.paid')), 'approved');
reset role;
select tests.ok((select count(*) = 1 and bool_and(l.unit_amount = 900) from public.invoices i join public.invoice_lines l on l.invoice_id = i.id where i.enrolment_id = (select id from public.enrolments where programme_id = current_setting('test.paid')::uuid)), 'a student pays the fee on a course not marked free');
select set_config('test.free_enr', (select id::text from public.enrolments where programme_id = current_setting('test.free')::uuid), false);
select set_config('test.free_inv', (select id::text from public.invoices where enrolment_id = current_setting('test.free_enr')::uuid and status <> 'void'), false);
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.void_invoice('%s', 'Redo for student status')$$, current_setting('test.free_inv')), 'the earlier full-fee draft is voided');
select tests.lives(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.free_enr')), 'a new draft is created');
reset role;
select tests.ok((select count(*) = 1 and bool_and(l.unit_amount = 0 and l.description like '%free for students%') from public.invoices i join public.invoice_lines l on l.invoice_id = i.id where i.enrolment_id = current_setting('test.free_enr')::uuid and i.status <> 'void'), 'an approved student on a free-for-students course gets a zero-amount invoice');

rollback;
