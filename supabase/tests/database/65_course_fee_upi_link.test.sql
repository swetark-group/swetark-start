-- One fee per course: the Finance fee and the UPI price follow each other; a free-for-students course is not bought by an approved student.
-- Tests for supabase/migrations/20270142000100_course_fee_upi_link.sql
begin;

select set_config('t.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('t.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_students) values
  ('FEE-A', 'Fee link A', 'published', false),
  ('FEE-B', 'Fee link B (free for students)', 'published', true);
reset role;
select set_config('t.a', (select id::text from public.programmes where code = 'FEE-A'), false);
select set_config('t.b', (select id::text from public.programmes where code = 'FEE-B'), false);

-- ---- Finance saves a fee: the UPI price follows (GST included, in paise)
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1800)$$, current_setting('t.org'), current_setting('t.a')), 'Finance sets a fee of 1800 rupees');
reset role;
select tests.ok((select price_paise = 180000 and active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price is 1800 rupees and active');

select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 2.5)$$, current_setting('t.org'), current_setting('t.a')), 'Finance changes the fee to 2.50 rupees');
reset role;
select tests.ok((select price_paise = 250 and active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price follows the change');

select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_programme_fee('%s', '%s', 'INR', 0.5)$$, current_setting('t.org'), current_setting('t.a')), 'a fee under 1 rupee (but not free) is refused', '22023');
select tests.throws(format($$select public.set_programme_fee('%s', '%s', 'INR', 2000000)$$, current_setting('t.org'), current_setting('t.a')), 'a fee above 10,00,000 rupees is refused', '22023');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'USD', 50)$$, current_setting('t.org'), current_setting('t.a')), 'a dollar fee is saved');
reset role;
select tests.ok((select price_paise = 250 and active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'a dollar fee does not touch the UPI price');

select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 0)$$, current_setting('t.org'), current_setting('t.a')), 'a fee of zero is saved');
reset role;
select tests.ok((select not active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'a fee of zero switches the UPI price off');

-- retiring the rupee fee switches the UPI price off too
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 700)$$, current_setting('t.org'), current_setting('t.a')), 'the fee is set again at 700');
reset role;
select tests.ok((select price_paise = 70000 and active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'and the UPI price is on again');
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.retire_programme_fee((select id from public.programme_fees where programme_id = '%s' and currency = 'INR' and status = 'active'))$$, current_setting('t.a')), 'Finance removes the rupee fee');
reset role;
select tests.ok((select not active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price is off');

-- ---- the UPI page sets a price: the fee follows (under the root organisation)
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.set_upi_trial_price('%s', 25000, true)$$, current_setting('t.b')), 'the Super Administrator sets a UPI price of 250 rupees');
reset role;
select tests.ok((select count(*) = 1 and bool_and(total_amount = 250.00 and tax_percent = 18 and amount = 211.86) from public.programme_fees where programme_id = current_setting('t.b')::uuid and currency = 'INR' and status = 'active'), 'the Finance fee has the same 250 rupee total (211.86 plus 18% tax)');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.set_upi_trial_price('%s', 30000, true)$$, current_setting('t.b')), 'the price is changed to 300 rupees');
reset role;
select tests.ok((select count(*) = 1 and bool_and(total_amount = 300.00) from public.programme_fees where programme_id = current_setting('t.b')::uuid and currency = 'INR' and status = 'active'), 'there is still exactly one active fee, now a 300 rupee total');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.set_upi_trial_price('%s', 30000, false)$$, current_setting('t.b')), 'removing the UPI price');
reset role;
select tests.ok((select count(*) = 1 from public.programme_fees where programme_id = current_setting('t.b')::uuid and currency = 'INR' and status = 'active'), 'removing the UPI price leaves the Finance fee in place');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.set_upi_trial_price('%s', 30000, true)$$, current_setting('t.b')), 'the UPI price is switched back on');
reset role;

-- ---- an approved student on a free-for-students course does not pay by UPI
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'UPI settings are saved');
select tests.lives($$select public.set_upi_trial_enabled(true)$$, 'UPI payment is switched on');
reset role;
select tests.ok(not private.is_student(tests.user_id('participant@stdp.test')), 'the participant is not a student yet');
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('t.b')), 'a person who is not a student can buy the free-for-students course');
reset role;
select private.grant_membership_role(tests.user_id('participant@stdp.test'), current_setting('t.org')::uuid, (select id from public.roles where code = 'student'), null);
select tests.ok(private.is_student(tests.user_id('participant@stdp.test')), 'the participant is now an approved student');
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('t.b')), 'an approved student cannot start a UPI payment for a free-for-students course', '23514');
reset role;

rollback;
