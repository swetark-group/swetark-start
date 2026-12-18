-- Phase 78: online payment of issued invoices, Razorpay first (PD-13.15)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);

-- invoices addressed to the participant: A 1000 (paid in full online), B 500 (paid by hand first), C 1000 (part-paid by hand first), U in USD, D left as a draft
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.ia', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"A","quantity":1,"unit_amount":1000}]'::jsonb)), false);
select set_config('test.ib', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"B","quantity":1,"unit_amount":500}]'::jsonb)), false);
select set_config('test.ic', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"C","quantity":1,"unit_amount":1000}]'::jsonb)), false);
select set_config('test.iu', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'USD', current_date + 30, '[{"description":"U","quantity":1,"unit_amount":10}]'::jsonb)), false);
select set_config('test.id', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"D","quantity":1,"unit_amount":10}]'::jsonb)), false);
select public.issue_invoice(current_setting('test.ia')::uuid);
select public.issue_invoice(current_setting('test.ib')::uuid);
select public.issue_invoice(current_setting('test.ic')::uuid);
select public.issue_invoice(current_setting('test.iu')::uuid);
reset role;

-- switched off by default
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.online_payments_enabled() = false, 'online payment starts switched off');
select tests.throws(format($$select * from public.begin_online_payment('%s')$$, current_setting('test.ia')), 'nothing can be started while it is off', '55000');
select tests.throws($$select public.set_online_payments_enabled(true)$$, 'a participant cannot switch it on', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.set_online_payments_enabled(true)$$, 'nor an organisation administrator', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_online_payments_enabled(true)$$, 'a Super Administrator switches it on');
reset role;

-- starting a payment
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select * from public.begin_online_payment('%s')$$, current_setting('test.ia')), 'only the addressee can pay an invoice', 'P0002');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select * from public.begin_online_payment('%s')$$, current_setting('test.id')), 'a draft cannot be paid', '23514');
select tests.throws(format($$select * from public.begin_online_payment('%s')$$, current_setting('test.iu')), 'only INR invoices for now', '23514');
select set_config('test.p1', (select online_payment_id::text from public.begin_online_payment(current_setting('test.ia')::uuid)), false);
select tests.ok((select amount = 1000 and amount_minor = 100000 and currency = 'INR' and provider = 'razorpay' from public.begin_online_payment(current_setting('test.ia')::uuid)), 'the attempt asks for the outstanding amount in paise');
select tests.ok((select count(*) = 1 from public.online_payments where invoice_id = current_setting('test.ia')::uuid), 'asking again reuses the open attempt');
reset role;

-- the provider order is remembered once; setting the same order again is harmless
set role service_role;
select public.online_payment_set_order(current_setting('test.p1')::uuid, 'order_test_1');
select public.online_payment_set_order(current_setting('test.p1')::uuid, 'order_test_1');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select provider_order_id = 'order_test_1' from public.begin_online_payment(current_setting('test.ia')::uuid)), 'asking again after the order exists returns the same order');
reset role;
-- a wrong amount is never applied
set role service_role;
select set_config('t.c1', public.online_payment_confirm('order_test_1', 'pay_test_1', 99900)::text, false);
reset role;
select tests.ok((current_setting('t.c1')::jsonb ->> 'status') = 'amount_mismatch', 'a payment of the wrong amount is refused');
select tests.ok((select status = 'failed' from public.online_payments where provider_order_id = 'order_test_1'), 'and the attempt is marked failed');
select tests.ok((select count(*) = 0 from public.payments where invoice_id = current_setting('test.ia')::uuid), 'no payment is recorded');

-- a correct payment is recorded on the invoice, once
select tests.authenticate_as('participant@stdp.test');
select set_config('test.p2', (select online_payment_id::text from public.begin_online_payment(current_setting('test.ia')::uuid)), false);
reset role;
select tests.ok(current_setting('test.p2') <> current_setting('test.p1'), 'a failed attempt is not reused');
set role service_role;
select public.online_payment_set_order(current_setting('test.p2')::uuid, 'order_test_2');
select set_config('t.c2', public.online_payment_confirm('order_test_2', 'pay_test_2', 100000)::text, false);
select set_config('t.c3', public.online_payment_confirm('order_test_2', 'pay_test_2', 100000)::text, false);
reset role;
select tests.ok((current_setting('t.c2')::jsonb ->> 'status') = 'paid', 'a correct payment is accepted');
select tests.ok((current_setting('t.c3')::jsonb ->> 'status') = 'already_paid', 'confirming it again does nothing');
select tests.ok((select count(*) = 1 and bool_and(amount = 1000 and method = 'other' and provider = 'razorpay' and provider_payment_id = 'pay_test_2' and recorded_by = tests.user_id('participant@stdp.test')) from public.payments where invoice_id = current_setting('test.ia')::uuid), 'one payment is recorded on the invoice with the provider details');
select tests.ok((select status = 'paid' from public.invoices where id = current_setting('test.ia')::uuid), 'the invoice is now paid');
select tests.ok((select status = 'paid' and payment_id is not null and review_note is null and paid_at is not null from public.online_payments where provider_order_id = 'order_test_2'), 'the attempt is paid with no review note');
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select * from public.begin_online_payment('%s')$$, current_setting('test.ia')), 'a paid invoice cannot be paid again', '23514');
reset role;

-- B: finance records the full amount by hand while an online attempt is open -> the late online payment is kept for review, not recorded
select tests.authenticate_as('participant@stdp.test');
select set_config('test.pb', (select online_payment_id::text from public.begin_online_payment(current_setting('test.ib')::uuid)), false);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.record_payment(current_setting('test.ib')::uuid, 500, 'cash', 'by hand', current_date);
reset role;
set role service_role;
select public.online_payment_set_order(current_setting('test.pb')::uuid, 'order_test_b');
select set_config('t.cb', public.online_payment_confirm('order_test_b', 'pay_test_b', 50000)::text, false);
reset role;
select tests.ok((current_setting('t.cb')::jsonb ->> 'status') = 'paid_needs_review', 'a payment for an invoice already paid is flagged');
select tests.ok((select payment_id is null and review_note like '%no longer payable%' from public.online_payments where provider_order_id = 'order_test_b'), 'it is kept, not recorded, with a note for finance');
select tests.ok((select count(*) = 1 from public.payments where invoice_id = current_setting('test.ib')::uuid), 'the invoice still has only the manual payment');

-- C: part-paid by hand while the attempt was open -> recorded, flagged as more than outstanding
select tests.authenticate_as('participant@stdp.test');
select set_config('test.pc', (select online_payment_id::text from public.begin_online_payment(current_setting('test.ic')::uuid)), false);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.record_payment(current_setting('test.ic')::uuid, 400, 'cash', 'by hand', current_date);
reset role;
set role service_role;
select public.online_payment_set_order(current_setting('test.pc')::uuid, 'order_test_c');
select set_config('t.cc', public.online_payment_confirm('order_test_c', 'pay_test_c', 100000)::text, false);
reset role;
select tests.ok((current_setting('t.cc')::jsonb ->> 'status') = 'paid_needs_review', 'a payment above what was outstanding is flagged');
select tests.ok((select payment_id is not null and review_note like '%more than was outstanding%' from public.online_payments where provider_order_id = 'order_test_c'), 'it is recorded with a note for finance');

-- failure notification from the provider (a new attempt on invoice C is not possible: it is paid; use a fresh invoice)
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.ie', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"E","quantity":1,"unit_amount":200}]'::jsonb)), false);
select public.issue_invoice(current_setting('test.ie')::uuid);
reset role;
select tests.authenticate_as('participant@stdp.test');
select set_config('test.pe', (select online_payment_id::text from public.begin_online_payment(current_setting('test.ie')::uuid)), false);
reset role;
set role service_role;
select public.online_payment_set_order(current_setting('test.pe')::uuid, 'order_test_e');
select public.online_payment_failed('order_test_e', 'Card declined');
reset role;
select tests.ok((select status = 'failed' and failure_message = 'Card declined' from public.online_payments where provider_order_id = 'order_test_e'), 'a failure notice marks the attempt failed');
select tests.ok((select status = 'issued' from public.invoices where id = current_setting('test.ie')::uuid), 'and the invoice stays issued');

-- who can see what
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 5 from public.online_payments), 'the payer sees their own attempts');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) = 0 from public.online_payments), 'another person sees none');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 5 from public.online_payments), 'finance staff see them all');
select tests.throws($$select public.online_payment_confirm('order_test_2', 'pay_test_9', 100000)$$, 'a signed-in person (even a Super Administrator) cannot confirm a payment', '42501');
select tests.throws($$select public.online_payment_failed('order_test_e', 'x')$$, 'nor record a failure', '42501');
select tests.throws($$select public.online_payment_set_order(gen_random_uuid(), 'order_x')$$, 'nor set an order', '42501');
select tests.throws($$insert into public.online_payments (invoice_id, organisation_id, user_id, provider, amount, currency) values (gen_random_uuid(), gen_random_uuid(), auth.uid(), 'razorpay', 1, 'INR')$$, 'and nobody can write the table directly', '42501');
reset role;
rollback;
