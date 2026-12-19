-- UPI-TRIAL (temporary): direct UPI payment with manual approval. Tests for supabase/migrations/20270134000100_upi_trial.sql
begin;

-- three published programmes: A (1180 rupees), B (1 rupee), C (500 rupees); D has no price
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('UPI-A', 'UPI programme A', 'published'), ('UPI-B', 'UPI programme B', 'published'),
  ('UPI-C', 'UPI programme C', 'published'), ('UPI-D', 'UPI programme D (no price)', 'published');
reset role;
select set_config('t.pa', (select id::text from public.programmes where code = 'UPI-A'), false);
select set_config('t.pb', (select id::text from public.programmes where code = 'UPI-B'), false);
select set_config('t.pc', (select id::text from public.programmes where code = 'UPI-C'), false);
select set_config('t.pd', (select id::text from public.programmes where code = 'UPI-D'), false);
select set_config('t.fy', private.upi_trial_fy(now()), false);

-- ---- switched off by default; only the Super Administrator controls it
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.upi_trial_enabled() = false, 'the trial starts switched off');
select tests.throws(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('t.pa')), 'no order can be started while it is off', '55000');
select tests.throws($$select public.set_upi_trial_enabled(true)$$, 'a participant cannot switch it on', '42501');
select tests.throws(format($$select public.set_upi_trial_price('%s', 118000, true)$$, current_setting('t.pa')), 'a participant cannot set a price', '42501');
select tests.throws($$select public.set_upi_trial_settings('a@okbank', 'X Co', null, null, '24')$$, 'a participant cannot change the settings', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.set_upi_trial_enabled(true)$$, 'nor can an organisation administrator', '42501');
reset role;

-- ---- settings and prices
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.set_upi_trial_settings('not a upi id', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'a bad UPI id is refused', '22023');
select tests.throws($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '99')$$, 'an unknown state is refused', '22023');
select tests.throws($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '27AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'the GSTIN must start with the state code', '22023');
select tests.throws($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', 'BADGSTIN', '1 Test Road, Ahmedabad', '24')$$, 'a malformed GSTIN is refused', '22023');
select tests.lives($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'the Super Administrator saves the settings');
select tests.throws(format($$select public.set_upi_trial_price('%s', 50, true)$$, current_setting('t.pa')), 'a price under 1 rupee is refused', '22023');
select tests.lives(format($$select public.set_upi_trial_price('%s', 118000, true)$$, current_setting('t.pa')), 'price A = 1180 rupees');
select tests.lives(format($$select public.set_upi_trial_price('%s', 100, true)$$, current_setting('t.pb')), 'price B = 1 rupee');
select tests.lives(format($$select public.set_upi_trial_price('%s', 50000, true)$$, current_setting('t.pc')), 'price C = 500 rupees');
select tests.lives($$select public.set_upi_trial_enabled(true)$$, 'the Super Administrator switches the trial on');
reset role;

-- ---- starting an order: the amount, name and e-mail come from the server
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.upi_trial_create_order('%s', '99')$$, current_setting('t.pa')), 'an unknown state is refused', '22023');
select tests.throws(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('t.pd')), 'a programme with no price cannot be bought', '23514');
select set_config('t.o1', (public.upi_trial_create_order(current_setting('t.pa')::uuid, '24') ->> 'id'), false);
select tests.ok((select (j ->> 'amount_paise')::int = 118000 and j ->> 'status' = 'awaiting_payment' and j ->> 'order_ref' like 'UPI%' and j ->> 'student_name' = 'Synthetic Participant'
                   and j -> 'pay' ->> 'pa' = 'swetark@okhdfcbank' and j -> 'pay' ->> 'pn' = 'Swetark Group' and (j ->> 'attempts_left')::int = 5
                   from (select public.upi_trial_get_order(current_setting('t.o1')::uuid) as j) s), 'the order has the server price, the profile name and the pay details');
select tests.ok((public.upi_trial_create_order(current_setting('t.pa')::uuid, '24') ->> 'id') = current_setting('t.o1'), 'asking again returns the same open order');
reset role;
-- nobody can read or write the tables directly
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select * from public.upi_trial_orders$$, 'orders cannot be read directly', '42501');
select tests.throws($$update public.upi_trial_orders set status = 'paid'$$, 'a student cannot mark an order paid', '42501');
select tests.throws($$select * from public.upi_trial_invoices$$, 'invoices cannot be read directly', '42501');
select tests.ok((select count(*) = 0 from public.upi_trial_settings), 'the settings (UPI id, GSTIN) show no rows to a student');
select tests.ok((select count(*) = 3 from public.upi_trial_prices), 'a student can see the active price list');
reset role;

-- ---- another student: cannot see this order
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select public.upi_trial_get_order('%s')$$, current_setting('t.o1')), 'another student cannot open the order', 'P0002');
select set_config('t.u1', (public.upi_trial_create_order(current_setting('t.pb')::uuid, '27') ->> 'id'), false);
reset role;

-- ---- the UTR rules
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select (j ->> 'ok')::boolean = false and j ->> 'reason' = 'bad_format' and (j ->> 'attempts_left')::int = 4
                   from (select public.upi_trial_submit_utr(current_setting('t.o1')::uuid, '12345') as j) s), 'a short UTR is refused and counts as an attempt');
select tests.ok((select j ->> 'reason' = 'bad_format' from (select public.upi_trial_submit_utr(current_setting('t.o1')::uuid, '12345678901a') as j) s), 'letters are refused');
select tests.ok((select (j ->> 'ok')::boolean and (j ->> 'attempts_left')::int = 2 from (select public.upi_trial_submit_utr(current_setting('t.o1')::uuid, '123456789012') as j) s), 'a 12-digit UTR is accepted');
select tests.ok((select j ->> 'status' = 'pending_review' and j ->> 'utr' = '123456789012' from (select public.upi_trial_get_order(current_setting('t.o1')::uuid) as j) s), 'the order is now under review');
select tests.ok((select j ->> 'reason' = 'not_awaiting' from (select public.upi_trial_submit_utr(current_setting('t.o1')::uuid, '999999999999') as j) s), 'an order under review takes no further UTR');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select j ->> 'reason' = 'duplicate' and (j ->> 'attempts_left')::int = 4 from (select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '123456789012') as j) s), 'a UTR already used on another order is refused');
select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '1');
select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '2');
select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '3');
select tests.ok((select j ->> 'reason' = 'bad_format' and (j ->> 'attempts_left')::int = 0 from (select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '4') as j) s), 'the fifth attempt is the last');
select tests.ok((select j ->> 'reason' = 'too_many_attempts' from (select public.upi_trial_submit_utr(current_setting('t.u1')::uuid, '555555555555') as j) s), 'after five attempts the order takes no more');
reset role;
select tests.ok((select attempts = 5 and status = 'awaiting_payment' and utr is null from public.upi_trial_orders where id = current_setting('t.u1')::uuid), 'the attempts were counted and the order is still unpaid');
select tests.ok((select count(*) = 5 from public.upi_trial_utr_attempts where order_id = current_setting('t.u1')::uuid), 'every attempt is recorded');

-- ---- only the Super Administrator reviews
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.upi_trial_admin_orders('pending_review')$$, 'a student cannot list orders to review', '42501');
select tests.throws(format($$select public.upi_trial_approve('%s')$$, current_setting('t.o1')), 'a student cannot approve their own order', '42501');
select tests.throws(format($$select public.upi_trial_reject('%s', 'no reason at all')$$, current_setting('t.o1')), 'nor reject one', '42501');
select tests.ok((select count(*) = 0 from public.enrolments where participant_id = tests.user_id('participant@stdp.test') and programme_id = current_setting('t.pa')::uuid), 'no access has been granted yet');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(format($$select public.upi_trial_approve('%s')$$, current_setting('t.o1')), 'an organisation administrator cannot approve', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select jsonb_array_length(public.upi_trial_admin_orders('pending_review')) = 1), 'the review list has the one pending order');
select tests.throws(format($$select public.upi_trial_approve('%s')$$, current_setting('t.u1')), 'an unpaid order cannot be approved', '23514');
select tests.ok((select j ->> 'status' = 'paid' and j ->> 'invoice_id' is not null from (select public.upi_trial_approve(current_setting('t.o1')::uuid) as j) s), 'approval marks the order paid and creates the invoice');
select tests.throws(format($$select public.upi_trial_approve('%s')$$, current_setting('t.o1')), 'an order cannot be approved twice', '23514');
select tests.ok((select count(*) = 1 from public.enrolments where participant_id = tests.user_id('participant@stdp.test') and programme_id = current_setting('t.pa')::uuid and status = 'active'), 'the student is enrolled and active');
reset role;

-- ---- the invoice: 1180 inclusive, same state => CGST + SGST
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select j ->> 'invoice_number' = 'INV/' || current_setting('t.fy') || '/0001' from (select public.upi_trial_get_invoice(current_setting('t.o1')::uuid) as j) s), 'the first invoice number of the year ends 0001');
select tests.ok((select (j ->> 'total_paise')::int = 118000 and (j ->> 'taxable_paise')::int = 100000 and (j ->> 'cgst_paise')::int = 9000 and (j ->> 'sgst_paise')::int = 9000 and (j ->> 'igst_paise')::int = 0
                   and j ->> 'sac' = '999293' and j ->> 'supplier_gstin' = '24AAAAA0000A1Z5' from (select public.upi_trial_get_invoice(current_setting('t.o1')::uuid) as j) s), '1180 = 1000 taxable + 90 CGST + 90 SGST, SAC 999293');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select public.upi_trial_get_invoice('%s')$$, current_setting('t.o1')), 'another student cannot open the invoice', 'P0002');
select tests.throws(format($$select public.upi_trial_get_invoice('%s')$$, current_setting('t.u1')), 'an unpaid order has no invoice', 'P0002');
reset role;

-- ---- second order, another state => IGST, number 0002
select tests.authenticate_as('participant@stdp.test');
select set_config('t.o2', (public.upi_trial_create_order(current_setting('t.pb')::uuid, '27') ->> 'id'), false);
select public.upi_trial_submit_utr(current_setting('t.o2')::uuid, '222222222222');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.upi_trial_approve(current_setting('t.o2')::uuid);
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select j ->> 'invoice_number' = 'INV/' || current_setting('t.fy') || '/0002' and (j ->> 'total_paise')::int = 100 and (j ->> 'taxable_paise')::int = 85
                   and (j ->> 'igst_paise')::int = 15 and (j ->> 'cgst_paise')::int = 0 and (j ->> 'sgst_paise')::int = 0 from (select public.upi_trial_get_invoice(current_setting('t.o2')::uuid) as j) s),
  'another state: 1 rupee = 0.85 taxable + 0.15 IGST, number 0002');
select tests.throws(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('t.pa')), 'an enrolled student cannot buy the same programme again', '23505');
reset role;

-- ---- rejection: reason required and shown; the UTR stays reserved
select tests.authenticate_as('unistudent@stdp.test');
select set_config('t.u2', (public.upi_trial_create_order(current_setting('t.pc')::uuid, '24') ->> 'id'), false);
select public.upi_trial_submit_utr(current_setting('t.u2')::uuid, '333333333333');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.upi_trial_reject('%s', 'no')$$, current_setting('t.u2')), 'a reason is needed', '22023');
select tests.ok((select j ->> 'status' = 'rejected' from (select public.upi_trial_reject(current_setting('t.u2')::uuid, 'Amount not found in the bank statement') as j) s), 'the Super Administrator rejects with a reason');
select tests.throws(format($$select public.upi_trial_reject('%s', 'Rejected again by mistake')$$, current_setting('t.u2')), 'a rejected order cannot be rejected again', '23514');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select j ->> 'status' = 'rejected' and j ->> 'reject_reason' = 'Amount not found in the bank statement' from (select public.upi_trial_get_order(current_setting('t.u2')::uuid) as j) s), 'the student sees the reason');
select set_config('t.u3', (public.upi_trial_create_order(current_setting('t.pc')::uuid, '24') ->> 'id'), false);
select tests.ok((select j ->> 'reason' = 'duplicate' from (select public.upi_trial_submit_utr(current_setting('t.u3')::uuid, '333333333333') as j) s), 'a rejected UTR cannot be used again');
reset role;

-- ---- 24-hour expiry
update public.upi_trial_orders set expires_at = now() - interval '1 hour' where id = current_setting('t.u3')::uuid;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select j ->> 'status' = 'expired' from (select public.upi_trial_get_order(current_setting('t.u3')::uuid) as j) s), 'an unpaid order older than 24 hours shows as expired');
select tests.ok((select j ->> 'reason' = 'expired' from (select public.upi_trial_submit_utr(current_setting('t.u3')::uuid, '444444444444') as j) s), 'and takes no UTR');
select tests.ok((select (public.upi_trial_create_order(current_setting('t.pc')::uuid, '24') ->> 'id') <> current_setting('t.u3')), 'a new order can then be started');
reset role;
select tests.ok((select count(*) = 1 from public.upi_trial_orders where id = current_setting('t.o1')::uuid and expires_at > created_at + interval '23 hours'), 'a new order expires in about 24 hours');

-- ---- the money and date helpers
select tests.ok((select taxable = 100000 and cgst = 9000 and sgst = 9000 and igst = 0 from private.upi_trial_gst_split(118000, true)), '1180 same state');
select tests.ok((select taxable = 85 and cgst = 0 and sgst = 0 and igst = 15 from private.upi_trial_gst_split(100, false)), '1 rupee other state');
select tests.ok((select taxable = 86 and cgst = 7 and sgst = 8 and taxable + cgst + sgst + igst = 101 from private.upi_trial_gst_split(101, true)), 'an odd paisa of GST goes to SGST and the parts add up');
select tests.ok(private.upi_trial_fy('2027-03-31 18:29:00+00') = '2026-27', 'until 31 March India time it is the old financial year');
select tests.ok(private.upi_trial_fy('2027-03-31 18:30:00+00') = '2027-28', 'from 1 April India time the new financial year starts');
select tests.ok(private.upi_trial_fy('2026-12-19 10:00:00+00') = '2026-27', 'December 2026 is 2026-27');

-- ---- switched off again: students cannot start or submit; the page data still reads
select tests.authenticate_as('superadmin@stdp.test');
select public.set_upi_trial_enabled(false);
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.upi_trial_submit_utr('%s', '777777777777')$$, current_setting('t.o1')), 'a UTR cannot be submitted while off', '55000');
reset role;

rollback;
