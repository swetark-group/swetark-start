-- Phase 63: "Fees not paid" (proposed PD-13.10)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) from public.fees_not_paid()) = 0, 'nobody owes anything at first');
select public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"Fee","quantity":1,"unit_amount":1000}]'::jsonb);
select tests.ok((select count(*) = 1 and bool_and(outstanding = 1000 and unissued_count = 1) from public.fees_not_paid()), 'a draft invoice counts for staff, as not yet issued, with its amount');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.fees_not_paid()) = 0, 'but the person is not told about a draft they have not been sent');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.issue_invoice((select id from public.invoices limit 1));
select tests.ok((select count(*) = 1 and bool_and(outstanding = 1000 and invoice_count = 1 and unissued_count = 0 and currency = 'INR') from public.fees_not_paid()), 'once issued it counts as issued, with its amount, for a person who can read finance');
-- a zero-amount invoice (free for students) never counts
select public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', null, '[{"description":"Free","quantity":1,"unit_amount":0}]'::jsonb);
select public.issue_invoice((select id from public.invoices where status = 'draft' limit 1));
select tests.ok((select invoice_count = 1 from public.fees_not_paid()), 'a zero-amount invoice is not counted');
select public.record_payment((select id from public.invoices where total_amount = 1000), 400, 'cash', null, current_date);
select tests.ok((select outstanding = 600 from public.fees_not_paid()), 'a part payment leaves the balance still counted');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(outstanding = 600) from public.fees_not_paid()), 'the person sees their own unpaid fees with the amount');
reset role;

-- someone who manages enrolments sees the flag but not the amount
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'learning_admin'), null);
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(outstanding is null) from public.fees_not_paid()), 'an enrolment manager sees the flag without the amount');
reset role;

-- another participant sees nothing about this person
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.fees_not_paid()) = 0, 'other people see nothing');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select public.record_payment((select id from public.invoices where total_amount = 1000), 600, 'cash', null, current_date);
select tests.ok((select count(*) from public.fees_not_paid()) = 0, 'once paid in full the flag disappears');
rollback;
