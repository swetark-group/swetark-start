-- UPI-TRIAL (temporary): QR upload, payment proof and "fees not paid". Tests for 20270135000100_upi_trial_qr_and_proof.sql
begin;

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('UPQ-A', 'QR programme A', 'published'), ('UPQ-B', 'QR programme B', 'published');
reset role;
select set_config('t.pa', (select id::text from public.programmes where code = 'UPQ-A'), false);
select set_config('t.pb', (select id::text from public.programmes where code = 'UPQ-B'), false);
select set_config('t.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select set_config('t.pid', tests.user_id('participant@stdp.test')::text, false);
select set_config('t.sid', tests.user_id('superadmin@stdp.test')::text, false);

-- ---- the QR image: only the Super Administrator uploads it; any signed-in person can see it
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$insert into storage.objects (bucket_id, name, owner) values ('upi-trial', 'qr/fake.png', auth.uid())$$, 'a student cannot upload a QR image', '42501');
select tests.throws($$select public.set_upi_trial_qr('qr/fake.png', 'fake.png')$$, 'a student cannot set the QR', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$insert into storage.objects (bucket_id, name, owner) values ('upi-trial', 'qr/my-qr.png', auth.uid())$$, 'the Super Administrator uploads the QR image');
select tests.throws($$select public.set_upi_trial_qr('other/my-qr.png', 'my-qr.png')$$, 'the QR must live under qr/', '23514');
select tests.throws($$select public.set_upi_trial_qr('qr/missing.png', 'missing.png')$$, 'the QR file must exist', 'P0002');
select tests.lives($$select public.set_upi_trial_qr('qr/my-qr.png', 'my-qr.png')$$, 'the QR is set');
select tests.lives($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'settings saved');
select tests.lives(format($$select public.set_upi_trial_price('%s', 118000, true)$$, current_setting('t.pa')), 'price A = 1180 rupees');
select tests.lives(format($$select public.set_upi_trial_price('%s', 50000, true)$$, current_setting('t.pb')), 'price B = 500 rupees');
select tests.lives($$select public.set_upi_trial_enabled(true)$$, 'switched on');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 from storage.objects where bucket_id = 'upi-trial' and name = 'qr/my-qr.png'), 'a student can see the QR image');
select tests.lives(format($$insert into storage.objects (bucket_id, name, owner) values ('upi-trial', '%s/shot1.png', auth.uid())$$, current_setting('t.pid')), 'a student uploads a screenshot into their own folder');
select tests.throws(format($$insert into storage.objects (bucket_id, name, owner) values ('upi-trial', '%s/evil.png', auth.uid())$$, current_setting('t.sid')), 'but not into someone else''s folder', '42501');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'upi-trial' and name like current_setting('t.pid') || '/%'), 'another student cannot see the screenshot');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 1 from storage.objects where bucket_id = 'upi-trial' and name like current_setting('t.pid') || '/%'), 'the Super Administrator can see the screenshot');
reset role;

-- ---- an order is shown with the QR path
select tests.authenticate_as('participant@stdp.test');
select set_config('t.o1', (public.upi_trial_create_order(current_setting('t.pa')::uuid, '24') ->> 'id'), false);
select tests.ok((select j -> 'pay' ->> 'qr_path' = 'qr/my-qr.png' from (select public.upi_trial_get_order(current_setting('t.o1')::uuid) as j) s), 'the pay details carry the QR path');

-- ---- sending the payment for verification
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '12345', 'Synthetic Participant', 118000, current_setting('t.pid') || '/shot1.png', 'shot1.png') ->> 'reason') = 'bad_format', 'a short UTR is refused');
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'X', 118000, current_setting('t.pid') || '/shot1.png', 'shot1.png') ->> 'reason') = 'bad_name', 'a one-letter name is refused');
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'Synthetic Participant', 100, current_setting('t.pid') || '/shot1.png', 'shot1.png') ->> 'reason') = 'wrong_amount', 'a different amount is refused');
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'Synthetic Participant', 118000, null, null) ->> 'reason') = 'no_proof', 'no screenshot is refused');
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'Synthetic Participant', 118000, current_setting('t.sid') || '/shot1.png', 'shot1.png') ->> 'reason') = 'no_proof', 'a file from someone else''s folder is refused');
select tests.ok((select (j ->> 'attempts_left')::int = 0 from (select public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'Synthetic Participant', 118000, current_setting('t.pid') || '/missing.png', 'missing.png') as j) s), 'failed attempts used up the 5 attempts');
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o1')::uuid, '123456789012', 'Synthetic Participant', 118000, current_setting('t.pid') || '/shot1.png', 'shot1.png') ->> 'reason') = 'too_many_attempts', 'no more attempts after 5');
-- second programme: a clean order that succeeds
select set_config('t.o2', (public.upi_trial_create_order(current_setting('t.pb')::uuid, '27') ->> 'id'), false);
select tests.ok((public.upi_trial_submit_payment(current_setting('t.o2')::uuid, '222233334444', 'Synthetic Participant', 50000, current_setting('t.pid') || '/shot1.png', 'shot1.png') ->> 'ok')::boolean, 'a complete payment is sent for verification');
select tests.ok((select j ->> 'status' = 'pending_review' and j ->> 'paid_name' = 'Synthetic Participant' and (j ->> 'paid_amount_paise')::int = 50000 and j ->> 'proof_name' = 'shot1.png'
                   from (select public.upi_trial_get_order(current_setting('t.o2')::uuid) as j) s), 'the order is under review and keeps name, amount and proof');
reset role;

-- ---- approval, then "fees not paid" for that course is settled
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.upi_trial_approve('%s')$$, current_setting('t.o2')), 'approved');
select set_config('t.enr', (public.upi_trial_get_order(current_setting('t.o2')::uuid) ->> 'enrolment_id'), false);
select public.create_invoice(current_setting('t.org')::uuid, current_setting('t.pid')::uuid, current_setting('t.enr')::uuid, 'INR', current_date + 30, '[{"description":"Course fee","quantity":1,"unit_amount":500}]'::jsonb);
select tests.ok((select count(*) = 0 from public.fees_not_paid() where participant_id = current_setting('t.pid')::uuid), 'an invoice linked to a course enrolment does not show as unpaid');
select public.create_invoice(current_setting('t.org')::uuid, current_setting('t.pid')::uuid, null, 'INR', current_date + 30, '[{"description":"Other fee","quantity":1,"unit_amount":700}]'::jsonb);
select tests.ok((select count(*) = 1 and bool_and(outstanding = 700) from public.fees_not_paid() where participant_id = current_setting('t.pid')::uuid), 'a different unpaid invoice still shows');
reset role;

-- ---- the hosted database refuses an UPDATE without WHERE; the local one does not, so check the source text
reset role;
select tests.ok(
  (select bool_and(pg_get_functiondef(p.oid) ~* 'where id;')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('set_upi_trial_enabled', 'set_upi_trial_qr', 'clear_upi_trial_qr', 'set_online_payments_enabled')),
  'the settings switch functions update their row with a WHERE clause');
select tests.ok(
  (select pg_get_functiondef('public.set_upi_trial_settings(text, text, text, text, text)'::regprocedure) ~* 'where id;'),
  'saving the UPI settings uses a WHERE clause');

rollback;
