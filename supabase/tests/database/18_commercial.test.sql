-- Commercial and revenue (M13) — proposed design PD-13 (manual payments only)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
-- a second finance officer (verifier@) in the participant's organisation, so recorder and reconciler can differ
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.create_invoice('%s', '%s', null, 'INR', current_date + 30, '[{"description":"Programme fee","quantity":1,"unit_amount":1000},{"description":"Materials","quantity":2,"unit_amount":250.50}]'::jsonb)$$, current_setting('test.org'), tests.user_id('participant@stdp.test')), 'a draft invoice is created');
select tests.throws(format($$select public.create_invoice('%s', null, null, 'INR', null, '[]'::jsonb)$$, current_setting('test.org')), 'an invoice needs lines', '22023');
select tests.throws(format($$select public.create_invoice('%s', '%s', null, 'INR', null, '[{"description":"x","unit_amount":1}]'::jsonb)$$, current_setting('test.org'), tests.user_id('uniadmin@stdp.test')), 'the addressee must belong to the organisation', '23514');
select tests.throws($$select public.record_payment((select id from public.invoices limit 1), 10, 'cash', null, current_date)$$, 'a draft cannot receive payments', '23514');
select tests.lives($$select public.issue_invoice((select id from public.invoices limit 1))$$, 'the invoice is issued');
select tests.ok((select total_amount from public.invoices limit 1) = 1501.00, 'the total is computed from the lines: 1000 + 2 x 250.50');
select tests.ok((select invoice_number from public.invoices limit 1) ~ '^INV-[0-9]{4}-[0-9]{6}$', 'and numbered');
select tests.throws($$select public.issue_invoice((select id from public.invoices limit 1))$$, 'it cannot be issued twice', '23514');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.invoices) = 1, 'the addressee sees their issued invoice');
select tests.ok((select count(*) from public.invoice_lines) = 2, 'and its lines');
select tests.throws($$select public.record_payment((select id from public.invoices limit 1), 10, 'cash', null, current_date)$$, 'but cannot record payments', '42501');
select tests.throws($$select public.void_invoice((select id from public.invoices limit 1), 'because I said so')$$, 'or void invoices', '42501');
select tests.ok((select count(*) from public.receivables_summary()) = 0, 'and sees no receivables');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.record_payment((select id from public.invoices limit 1), 2000, 'bank_transfer', 'UTR1', current_date)$$, 'overpayment is refused', '23514');
select tests.throws($$select public.record_payment((select id from public.invoices limit 1), 100, 'bank_transfer', 'UTR1', current_date + 1)$$, 'a future received date is refused', '22023');
select tests.lives($$select public.record_payment((select id from public.invoices limit 1), 500, 'bank_transfer', 'UTR1', current_date)$$, 'a part payment is recorded');
select tests.ok((select status from public.invoices limit 1) = 'part_paid', 'the invoice becomes part paid');
select tests.throws($$select public.void_invoice((select id from public.invoices limit 1), 'wrong customer')$$, 'a paid-into invoice cannot be voided', '23514');
select tests.throws($$select public.reconcile_payment((select id from public.payments limit 1))$$, 'the recorder cannot reconcile their own payment', '42501');
select tests.ok((select outstanding || '/' || unreconciled_payments from public.receivables_summary()) = '1001.00/1', 'receivables: 1001.00 outstanding, one unreconciled payment');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.lives($$select public.reconcile_payment((select id from public.payments limit 1))$$, 'a different finance officer reconciles it');
select tests.throws($$select public.reconcile_payment((select id from public.payments limit 1))$$, 'and it cannot be reconciled twice', '23514');
select tests.lives($$select public.record_payment((select id from public.invoices limit 1), 1001, 'cash', null, current_date)$$, 'the balance is paid');
select tests.ok((select status from public.invoices limit 1) = 'paid', 'the invoice is paid');
select tests.throws($$select public.record_payment((select id from public.invoices limit 1), 1, 'cash', null, current_date)$$, 'a paid invoice takes no more payments', '23514');
select tests.throws($$select public.reverse_payment((select id from public.payments where amount = 1001 limit 1), 'no')$$, 'a reversal needs a reason', '22023');
select tests.lives($$select public.reverse_payment((select id from public.payments where amount = 1001 limit 1), 'Cash not received')$$, 'a payment is reversed');
select tests.ok((select count(*) from public.payments) = 2, 'the reversed payment is kept');
select tests.ok((select status from public.invoices limit 1) = 'part_paid', 'and the invoice drops back to part paid');
select tests.throws($$select public.reconcile_payment((select id from public.payments where amount = 1001 limit 1))$$, 'a reversed payment cannot be reconciled', '23514');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.invoices) = 0 and (select count(*) from public.payments) = 0, 'other people see no invoices or payments');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) from public.invoices) = 0, 'another organisation''s administrator sees no invoices');
select tests.throws(format($$select public.create_invoice('%s', null, null, 'INR', null, '[{"description":"x","unit_amount":1}]'::jsonb)$$, current_setting('test.org')), 'and cannot draft one', '42501');
reset role;

-- void a fresh draft-to-issued invoice with no payments
select tests.authenticate_as('superadmin@stdp.test');
select public.create_invoice(current_setting('test.org')::uuid, null, null, 'USD', null, '[{"description":"Workshop","unit_amount":50}]'::jsonb);
select public.issue_invoice((select id from public.invoices where currency = 'USD'));
select tests.throws($$select public.void_invoice((select id from public.invoices where currency = 'USD'), 'no')$$, 'a void needs a reason', '22023');
select tests.lives($$select public.void_invoice((select id from public.invoices where currency = 'USD'), 'Issued in error')$$, 'an unpaid invoice is voided');
select tests.ok((select count(*) from public.receivables_summary() where currency = 'USD') = 0, 'voided invoices do not count as receivables');
reset role;
rollback;
