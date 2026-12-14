-- Phase 40: tax rates shared by every organisation (PD-13.8)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

-- a finance officer cannot set a shared rate; a Super Administrator can
select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select public.set_tax_rate(null, 'GST', 18)$$, 'a finance officer cannot set a rate for every organisation', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.set_tax_rate(null, '', 18)$$, 'a shared rate needs a name', '22023');
select tests.throws($$select public.set_tax_rate(null, 'GST', 150)$$, 'and a percentage from 0 to 100', '22023');
select set_config('test.t1', (select public.set_tax_rate(null, 'GST', 18)::text), false);
select tests.ok((select organisation_id is null and percent = 18 and status = 'active' from public.tax_rates where id = current_setting('test.t1')::uuid), 'a shared rate has no organisation');
select set_config('test.t2', (select public.set_tax_rate(null, 'gst', 12)::text), false);
select tests.ok((select count(*) = 1 from public.tax_rates where organisation_id is null and status = 'active' and lower(name) = 'gst'), 'setting the same name again replaces the earlier shared rate');
select tests.ok((select status = 'inactive' from public.tax_rates where id = current_setting('test.t1')::uuid), 'the earlier one is retired, not deleted');
reset role;

-- visible to finance staff of an organisation
select tests.authenticate_as('verifier@stdp.test');
select tests.ok(exists (select 1 from public.tax_rates where id = current_setting('test.t2')::uuid), 'finance staff can see the shared rate');
select tests.lives(format($$select public.set_tax_rate('%s', 'Local levy', 2)$$, current_setting('test.org')), 'an organisation-specific rate still works');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from public.tax_rates), 'a participant cannot read tax rates');
reset role;

-- an invoice in the organisation can use the shared rate: 1000 at 12% = 120; total 1120
select tests.authenticate_as('verifier@stdp.test');
select set_config('test.inv', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"Fee","quantity":1,"unit_amount":1000}]'::jsonb)), false);
select tests.lives(format($$select public.set_invoice_tax('%s', '%s')$$, current_setting('test.inv'), current_setting('test.t2')), 'the shared rate is chosen on an invoice');
select tests.throws(format($$select public.set_invoice_tax('%s', '%s')$$, current_setting('test.inv'), current_setting('test.t1')), 'a retired shared rate cannot be chosen', '23514');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv')), 'issued');
select tests.ok((select lower(tax_name) = 'gst' and tax_percent = 12 and tax_amount = 120.00 and total_amount = 1120.00 from public.invoices where id = current_setting('test.inv')::uuid), 'tax comes from the shared rate: 1000 + 120 = 1120');

-- quotation can use it too
select tests.ok((select count(*) = 1 from public.create_quotation(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'INR', current_date + 10, current_setting('test.t2')::uuid, '[{"description":"Workshop","quantity":1,"unit_amount":100}]'::jsonb)), 'a quotation can use the shared rate');
reset role;

-- retiring
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.retire_tax_rate('%s')$$, current_setting('test.t2')), 'a finance officer cannot retire a shared rate', '42501');
select tests.throws($$select public.retire_tax_rate(gen_random_uuid())$$, 'an unknown rate is refused', 'P0002');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.retire_tax_rate('%s')$$, current_setting('test.t2')), 'a Super Administrator retires it');
select tests.ok((select status = 'inactive' from public.tax_rates where id = current_setting('test.t2')::uuid), 'it is inactive');
reset role;
rollback;
