-- Phase 39: invoice discounts (PD-13.6) and automatic draft invoice on enrolment approval (PD-13.7)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-AUTO', 'Auto invoice programme', 'published'), ('PRG-NOFEE', 'No fee programme', 'published');
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-AUTO'), false);
select set_config('test.prog2', (select id::text from public.programmes where code = 'PRG-NOFEE'), false);

select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_tax_rate('%s', 'Test tax', 10)$$, current_setting('test.org')), 'a tax rate is typed in');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 2500)$$, current_setting('test.org'), current_setting('test.prog')), 'a fee is set for the first programme only');
reset role;

-- the participant requests both programmes; the administrator approves both
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'enrolment in the programme with a fee');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog2')), 'enrolment in the programme without a fee');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.decide_enrolment((select id from public.enrolments where programme_id = '%s'), true, 'ok')$$, current_setting('test.prog')), 'the first enrolment is approved');
select tests.lives(format($$select public.decide_enrolment((select id from public.enrolments where programme_id = '%s'), true, 'ok')$$, current_setting('test.prog2')), 'the second enrolment is approved');
reset role;

-- a draft invoice exists for the first enrolment only, with the fee as its line
select tests.ok((select count(*) = 1 from public.invoices i join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.prog')::uuid and i.status = 'draft' and i.participant_id = tests.user_id('participant@stdp.test') and i.currency = 'INR'), 'approval drafts one invoice for the participant');
select tests.ok((select count(*) = 0 from public.invoices i join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.prog2')::uuid), 'no invoice when the programme has no fee');
select set_config('test.inv', (select i.id::text from public.invoices i join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.prog')::uuid), false);
select tests.ok((select count(*) = 1 and bool_and(unit_amount = 2500 and quantity = 1) from public.invoice_lines where invoice_id = current_setting('test.inv')::uuid), 'its line is the programme fee, 2500');
select tests.authenticate_as('verifier@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'invoice.drafted'), 'finance staff are notified of the draft');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from public.invoices where id = current_setting('test.inv')::uuid), 'the participant does not see a draft');
reset role;

-- discount rules
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_invoice_discount('%s', 'percent', 10, null)$$, current_setting('test.inv')), 'a participant cannot give a discount', '42501');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_invoice_discount('%s', 'bogus', 10, null)$$, current_setting('test.inv')), 'the discount type must be percent or amount', '22023');
select tests.throws(format($$select public.set_invoice_discount('%s', 'percent', 0, null)$$, current_setting('test.inv')), 'a discount must be above zero', '22023');
select tests.throws(format($$select public.set_invoice_discount('%s', 'percent', 150, null)$$, current_setting('test.inv')), 'a percentage cannot exceed 100', '22023');
select tests.throws(format($$select public.set_invoice_discount('%s', 'amount', 3000, null)$$, current_setting('test.inv')), 'an amount cannot exceed the subtotal', '22023');
select tests.lives(format($$select public.set_invoice_discount('%s', 'percent', 10, 'Early-bird offer')$$, current_setting('test.inv')), '10 percent is applied with a reason');
select tests.lives(format($$select public.set_invoice_tax('%s', (select id from public.tax_rates where name = 'Test tax'))$$, current_setting('test.inv')), 'tax is chosen as well');
reset role;

-- issued by someone else: 2500 - 250 = 2250; tax 10% of 2250 = 225; total 2475
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv')), 'the invoice is issued by someone else');
select tests.ok((select subtotal = 2500.00 and discount_amount = 250.00 and tax_amount = 225.00 and total_amount = 2475.00 and discount_reason = 'Early-bird offer' from public.invoices where id = current_setting('test.inv')::uuid), 'discount comes off before tax: 2500 - 250 + 225 = 2475');
select tests.throws(format($$select public.set_invoice_discount('%s', 'percent', 5, null)$$, current_setting('test.inv')), 'a discount cannot change after issue', '23514');
reset role;

-- a fixed-amount discount on a manually drafted invoice, no tax: 1000 - 100 = 900
select tests.authenticate_as('verifier@stdp.test');
select set_config('test.inv2', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"Workshop","quantity":1,"unit_amount":1000}]'::jsonb)), false);
select tests.lives(format($$select public.set_invoice_discount('%s', 'amount', 100, null)$$, current_setting('test.inv2')), 'a fixed discount of 100');
select tests.lives(format($$select public.set_invoice_discount('%s', null, null, null)$$, current_setting('test.inv2')), 'a discount can be removed on a draft');
select tests.ok((select discount_type is null and discount_value is null and discount_reason is null from public.invoices where id = current_setting('test.inv2')::uuid), 'removing it clears all three fields');
select tests.lives(format($$select public.set_invoice_discount('%s', 'amount', 100, null)$$, current_setting('test.inv2')), 'a fixed discount of 100 again');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv2')), 'issued');
select tests.ok((select discount_amount = 100.00 and tax_amount = 0 and total_amount = 900.00 from public.invoices where id = current_setting('test.inv2')::uuid), 'total is 900 with no tax');
select tests.ok((select invoiced = 3375.00 from public.receivables_summary()), 'receivables count the discounted totals: 2475 + 900');
reset role;

rollback;
