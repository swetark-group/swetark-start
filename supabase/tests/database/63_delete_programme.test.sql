-- Deleting a course with everything tied to it. Tests for 20270140000100_delete_programme_with_records.sql
begin;

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('DEL-EMPTY', 'Course with no students', 'published'), ('DEL-USED', 'Course with a student', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Module one', 1 from public.programmes where code in ('DEL-EMPTY', 'DEL-USED');
reset role;
insert into public.exam_chapters (programme_id, title, sequence) select id, 'Chapter one', 1 from public.programmes where code in ('DEL-EMPTY', 'DEL-USED');
select set_config('t.empty', (select id::text from public.programmes where code = 'DEL-EMPTY'), false);
select set_config('t.used', (select id::text from public.programmes where code = 'DEL-USED'), false);
select set_config('t.pid', tests.user_id('participant@stdp.test')::text, false);
select set_config('t.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);

-- a student enrols, is approved, sits an exam, gets a certificate and invoices
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('t.used')), 'a participant enrols in DEL-USED');
select tests.throws(format($$select public.delete_programme('%s')$$, current_setting('t.empty')), 'a participant cannot delete a course', '42501');
select tests.throws(format($$select public.programme_delete_impact('%s')$$, current_setting('t.empty')), 'nor see the delete counts', '42501');
reset role;
select set_config('t.enrolment', (select id::text from public.enrolments where programme_id = current_setting('t.used')::uuid), false);
insert into public.assessments (programme_id, title, status) values (current_setting('t.used')::uuid, 'Final exam', 'published');
insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id)
  select a.id, current_setting('t.enrolment')::uuid, current_setting('t.pid')::uuid, current_setting('t.org')::uuid, 80, 'pass', tests.user_id('superadmin@stdp.test')
  from public.assessments a where a.programme_id = current_setting('t.used')::uuid;
insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, status, result_id)
  select r.assessment_id, r.enrolment_id, r.participant_id, r.organisation_id, 'submitted', r.id from public.assessment_results r where r.enrolment_id = current_setting('t.enrolment')::uuid;
insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by)
  values ('DEL-CERT-1', current_setting('t.pid')::uuid, current_setting('t.enrolment')::uuid, current_setting('t.used')::uuid, current_setting('t.org')::uuid, tests.user_id('superadmin@stdp.test'));
insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, total_amount, status, invoice_number)
  values (current_setting('t.org')::uuid, current_setting('t.pid')::uuid, current_setting('t.enrolment')::uuid, 'INR', 1000, 'issued', 'DEL-INV-1'),
         (current_setting('t.org')::uuid, current_setting('t.pid')::uuid, current_setting('t.enrolment')::uuid, 'INR', 500, 'draft', null);
insert into public.course_sessions (course_id, starts_at, ends_at, mode, location)
  select id, now() + interval '1 day', now() + interval '1 day 2 hours', 'online', 'Video call' from public.courses where programme_id = current_setting('t.used')::uuid;

insert into public.upi_trial_orders (student_id, student_name, state_code, programme_id, programme_name, amount_paise, status, utr, enrolment_id)
  values (current_setting('t.pid')::uuid, 'Test Student', '24', current_setting('t.used')::uuid, 'Course with a student', 100000, 'paid', '123456789012', current_setting('t.enrolment')::uuid),
         (current_setting('t.pid')::uuid, 'Test Student', '24', current_setting('t.used')::uuid, 'Course with a student', 100000, 'pending_review', '123456789013', null);

-- someone administers the course
insert into public.programme_assignments (user_id, programme_id) values (current_setting('t.pid')::uuid, current_setting('t.used')::uuid);

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select (i->>'enrolments')::int = 1 and (i->>'certificates')::int = 1 and (i->>'assessment_results')::int = 1
                    and (i->>'exam_attempts')::int = 1 and (i->>'sessions')::int = 1 and (i->>'chapters')::int = 1
                    and (i->>'invoices_kept')::int = 1 and (i->>'draft_invoices_deleted')::int = 1
                 from public.programme_delete_impact(current_setting('t.used')::uuid) i), 'the impact preview counts what will go and what is kept');
select tests.throws($$select public.delete_programme(gen_random_uuid())$$, 'an unknown course is refused', 'P0002');
select tests.lives(format($$select public.delete_programme('%s')$$, current_setting('t.used')), 'the Super Administrator deletes a course that students use');
reset role;
select tests.ok((select count(*) = 0 from public.programmes where code = 'DEL-USED'), 'the course is gone');
select tests.ok((select count(*) = 0 from public.enrolments where id = current_setting('t.enrolment')::uuid), 'its enrolment is gone');
select tests.ok((select count(*) = 0 from public.certificates where certificate_number = 'DEL-CERT-1'), 'the certificate issued to the student is gone');
select tests.ok((select count(*) = 0 from public.assessment_results where enrolment_id = current_setting('t.enrolment')::uuid)
            and (select count(*) = 0 from public.exam_attempts where enrolment_id = current_setting('t.enrolment')::uuid), 'results and exam attempts are gone');
select tests.ok((select count(*) = 0 from public.courses where programme_id = current_setting('t.used')::uuid)
            and (select count(*) = 0 from public.exam_chapters where programme_id = current_setting('t.used')::uuid)
            and (select count(*) = 0 from public.course_sessions where course_id not in (select id from public.courses)), 'modules, chapters and sessions are gone');
select tests.ok((select count(*) = 1 from public.invoices where invoice_number = 'DEL-INV-1' and enrolment_id is null), 'the issued invoice is kept, unlinked');
select tests.ok((select count(*) = 0 from public.invoices where participant_id = current_setting('t.pid')::uuid and invoice_number is null and total_amount = 500), 'the draft invoice is deleted');
select tests.ok((select count(*) = 2 from public.upi_trial_orders where programme_id is null and enrolment_id is null and programme_name = 'Course with a student'), 'UPI payment orders are kept, unlinked, with the course name');
select tests.ok((select status = 'rejected' from public.upi_trial_orders where utr = '123456789013'), 'an order still waiting for review is rejected');
select tests.ok((select status = 'paid' from public.upi_trial_orders where utr = '123456789012'), 'a paid order stays paid');
select tests.ok((select count(*) >= 1 from public.audit_events where table_name = 'certificates' and action = 'DELETE'), 'the deleted certificate is in the audit trail');
select tests.ok((select count(*) >= 1 from public.audit_events where table_name = 'programmes' and action = 'DELETE'), 'the delete is in the audit trail');

select tests.ok((select count(*) = 1 from public.programme_assignments
                  where user_id = current_setting('t.pid')::uuid and programme_id is null and status = 'ended' and ended_at is not null),
                'the Programme Administrator assignment is ended and kept as history');
-- guard: a table added later that points at a course must be handled by delete_programme too
select tests.ok(not exists (select 1 from pg_constraint c join pg_class t on t.oid = c.conrelid
                             where c.contype = 'f' and c.confrelid = 'public.programmes'::regclass
                               and position('public.' || t.relname in (select prosrc from pg_proc where proname = 'delete_programme')) = 0),
                'delete_programme deals with every table that points at a course');

-- an empty course still deletes
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.delete_programme('%s')$$, current_setting('t.empty')), 'a course with no student records is deleted');
reset role;
select tests.ok((select count(*) = 0 from public.courses where programme_id = current_setting('t.empty')::uuid)
            and (select count(*) = 0 from public.exam_chapters where programme_id = current_setting('t.empty')::uuid), 'its modules and chapters are gone too');

rollback;
