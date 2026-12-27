-- Administrator-run reminders — proposed design PD-11
begin;
-- facts: a stale availability, an overdue invoice, an expiring certificate, an old pending enrolment (set up as database owner)
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
insert into public.participant_availability (owner_id, organisation_id, status, confirmed_at)
  values (tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'immediate', now() - interval '200 days');
insert into public.programmes (code, name, status) values ('PRG-REM', 'Reminder programme', 'published');
insert into public.enrolments (programme_id, participant_id, organisation_id, status, requested_at)
  select id, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'requested', now() - interval '5 days' from public.programmes where code = 'PRG-REM';
insert into public.invoices (invoice_number, organisation_id, participant_id, currency, total_amount, status, due_on)
  values ('INV-TEST-000001', current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'INR', 100, 'issued', current_date - 3);
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  select id, tests.user_id('unistudent@stdp.test'), current_setting('test.org')::uuid, 'completed' from public.programmes where code = 'PRG-REM';
insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by, valid_until)
  select 'STDP-TEST-000001', e.participant_id, e.id, e.programme_id, e.organisation_id, tests.user_id('superadmin@stdp.test'), current_date + 10
  from public.enrolments e where e.status = 'completed';

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select * from public.preview_reminders()$$, 'a participant cannot preview reminders', '42501');
select tests.throws($$select * from public.run_reminders()$$, 'or run them', '42501');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select * from public.run_reminders()$$, 'an organisation administrator cannot run reminders', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select string_agg(kind || ':' || recipients, ',' order by kind) from public.preview_reminders()) like 'certificate_expiring:1,enrolment_pending:%,invoice_overdue:1', 'the preview counts what is due, from recorded facts');
select tests.ok((select count(*) from public.notifications where kind like 'reminder.%') = 0, 'a preview sends nothing');
select tests.lives($$select * from public.run_reminders()$$, 'an administrator runs the reminders');
select tests.ok((select count(*) from public.reminder_runs) = 1, 'the run is logged');
select tests.ok((select count(*) from public.preview_reminders()) = 0, 'an immediate second run finds nothing due (7-day cool-down)');
select set_config('test.n', (select count(*)::text from public.notifications where kind like 'reminder.%'), false);
select tests.lives($$select * from public.run_reminders()$$, 'a repeat run is harmless');
select tests.ok((select count(*) from public.notifications where kind like 'reminder.%') = current_setting('test.n')::bigint, 'and sends no duplicate notifications');
select tests.throws($$update public.reminder_runs set counts = '{}'$$, 'the run history cannot be edited', '42501');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'reminder.invoice_overdue') and not exists (select 1 from public.notifications where kind = 'reminder.availability_stale'), 'the participant received in-app reminders, and none about availability');
select tests.ok((select count(*) from public.notifications where kind = 'reminder.invoice_overdue') = 1, 'and received exactly one despite the repeat run');
select tests.ok((select count(*) from public.reminder_runs) = 0, 'and cannot read the run history');
reset role;
rollback;
