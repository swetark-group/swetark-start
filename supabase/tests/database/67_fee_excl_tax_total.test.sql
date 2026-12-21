-- Fee without tax + tax rate + total; the total is the UPI price; the UPI tax invoice uses the stored rate.
-- Tests for supabase/migrations/20270144000100_fee_excl_tax_total.sql
begin;

select set_config('t.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('t.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('TAX-A', 'Tax fee A', 'published'), ('TAX-B', 'Tax fee B', 'published');
reset role;
select set_config('t.a', (select id::text from public.programmes where code = 'TAX-A'), false);
select set_config('t.b', (select id::text from public.programmes where code = 'TAX-B'), false);

-- two saved rates (one shared) and one for another organisation
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_tax_rate('%s', 'GST 18', 18)$$, current_setting('t.org')), 'a 18% rate is saved');
select tests.lives(format($$select public.set_tax_rate('%s', 'GST 5', 5)$$, current_setting('t.org')), 'a 5% rate is saved');
reset role;
select set_config('t.r18', (select id::text from public.tax_rates where name = 'GST 18'), false);
select set_config('t.r5', (select id::text from public.tax_rates where name = 'GST 5'), false);

-- ---- fee 1000 without tax + 18% -> total 1180 -> UPI price 1180 at 18%
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000, '%s')$$, current_setting('t.org'), current_setting('t.a'), current_setting('t.r18')), 'Finance sets a fee of 1000 without tax and 18% tax');
reset role;
select tests.ok((select amount = 1000 and tax_percent = 18 and tax_name = 'GST 18' and total_amount = 1180 from public.programme_fees where programme_id = current_setting('t.a')::uuid and status = 'active'), 'the fee row holds 1000, 18% and a total of 1180');
select tests.ok((select price_paise = 118000 and tax_percent = 18 and active from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price is the 1180 total at 18%');

-- ---- 5%: 1000 -> 1050
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000, '%s')$$, current_setting('t.org'), current_setting('t.a'), current_setting('t.r5')), 'the rate is changed to 5%');
reset role;
select tests.ok((select price_paise = 105000 and tax_percent = 5 from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price is 1050 at 5%');
select tests.ok((select count(*) = 1 from public.programme_fees where programme_id = current_setting('t.a')::uuid and status = 'active'), 'only one active fee');

-- ---- no tax: total = fee
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 700)$$, current_setting('t.org'), current_setting('t.a')), 'a fee without any tax');
reset role;
select tests.ok((select amount = 700 and total_amount = 700 and tax_percent = 0 and tax_rate_id is null from public.programme_fees where programme_id = current_setting('t.a')::uuid and status = 'active'), 'the total equals the fee');
select tests.ok((select price_paise = 70000 and tax_percent = 0 from public.upi_trial_prices where programme_id = current_setting('t.a')::uuid), 'the UPI price is 700 with no tax');

-- ---- a rate that does not exist / is not usable is refused; so is a total under 1 rupee
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000, '%s')$$, current_setting('t.org'), current_setting('t.a'), gen_random_uuid()), 'an unknown tax rate is refused', '23514');
select tests.throws(format($$select public.set_programme_fee('%s', '%s', 'INR', 0.5, null)$$, current_setting('t.org'), current_setting('t.a')), 'a total under 1 rupee is refused', '22023');
reset role;

-- ---- the UPI tax invoice uses the stored rate: 5%, same state -> taxable = round(total x 100 / 105)
select tests.ok((select taxable = 100000 and cgst = 2500 and sgst = 2500 and igst = 0 from private.upi_trial_gst_split(105000, true, 5)), 'a 1050 total at 5% splits into 1000 + 25 + 25 (CGST and SGST)');
select tests.ok((select taxable = 100000 and igst = 5000 and cgst = 0 and sgst = 0 from private.upi_trial_gst_split(105000, false, 5)), 'and into 1000 + 50 IGST for another state');
select tests.ok((select taxable = 70000 and cgst = 0 and sgst = 0 and igst = 0 from private.upi_trial_gst_split(70000, true, 0)), 'no tax: nothing to split');
select tests.ok((select taxable = 100000 and cgst = 9000 and sgst = 9000 from private.upi_trial_gst_split(118000, true)), 'the old two-argument form still means 18%');

-- an order copies the price's rate, and the approved invoice uses it
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000, '%s')$$, current_setting('t.org'), current_setting('t.b'), current_setting('t.r5')), 'fee 1000 + 5% on the second programme');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'UPI settings are saved');
select tests.lives($$select public.set_upi_trial_enabled(true)$$, 'UPI payment is switched on');
reset role;
select tests.authenticate_as('participant@stdp.test');
select set_config('t.o', (public.upi_trial_create_order(current_setting('t.b')::uuid, '24') ->> 'id'), false);
reset role;
select tests.ok((select amount_paise = 105000 and tax_percent = 5 from public.upi_trial_orders where id = current_setting('t.o')::uuid), 'the order holds 1050 and 5%');
update public.upi_trial_orders set status = 'pending_review', utr = '123456789012', submitted_at = now() where id = current_setting('t.o')::uuid;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.upi_trial_approve('%s')$$, current_setting('t.o')), 'the Super Administrator approves it');
reset role;
select tests.ok((select total_paise = 105000 and taxable_paise = 100000 and cgst_paise = 2500 and sgst_paise = 2500 and tax_percent = 5 from public.upi_trial_invoices where order_id = current_setting('t.o')::uuid), 'the UPI invoice splits 1050 into 1000 + 2.5% + 2.5%');

-- ---- an enrolment's draft invoice starts with the fee's tax rate
select tests.ok((select count(*) = 1 from public.invoices where enrolment_id = (select id from public.enrolments where programme_id = current_setting('t.b')::uuid and participant_id = tests.user_id('participant@stdp.test'))), 'the enrolment has a draft invoice');
select tests.ok((select tax_rate_id = current_setting('t.r5')::uuid and (select unit_amount from public.invoice_lines where invoice_id = i.id limit 1) = 1000 from public.invoices i where enrolment_id = (select id from public.enrolments where programme_id = current_setting('t.b')::uuid and participant_id = tests.user_id('participant@stdp.test'))), 'the draft invoice has the 5% rate and the fee of 1000 without tax');

rollback;
