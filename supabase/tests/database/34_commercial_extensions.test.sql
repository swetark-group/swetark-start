-- M13 fees, tax, quotations, credit notes, refunds (PD-13.1 to PD-13.5)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);
insert into public.programmes (code, name, status) values ('PRG-FEE', 'Fee programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-FEE'), false);

-- finance officer (verifier@) manages fees and tax
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_tax_rate('%s', '', 18)$$, current_setting('test.org')), 'a tax rate needs a name', '22023');
select tests.lives(format($$select public.set_tax_rate('%s', 'Test tax', 10)$$, current_setting('test.org')), 'a tax rate typed in by an administrator');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 2000)$$, current_setting('test.org'), current_setting('test.prog')), 'a fee is set for a programme');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 2500)$$, current_setting('test.org'), current_setting('test.prog')), 'setting it again replaces the earlier fee');
select tests.ok((select count(*) = 1 and bool_and(amount = 2500) from public.programme_fees where status = 'active'), 'only the latest fee is active');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_tax_rate('%s', 'Mine', 5)$$, current_setting('test.org')), 'a participant cannot set tax', '42501');
select tests.ok((select count(*) from public.programme_fees) = 0, 'and cannot read the price list');
reset role;

-- an invoice with tax: 1000 + 2 x 250.50 = 1501.00; 10% tax = 150.10; total 1651.10
select tests.authenticate_as('verifier@stdp.test');
select set_config('test.inv', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"Fee","quantity":1,"unit_amount":1000},{"description":"Materials","quantity":2,"unit_amount":250.50}]'::jsonb)), false);
select tests.lives(format($$select public.set_invoice_tax('%s', (select id from public.tax_rates where name = 'Test tax'))$$, current_setting('test.inv')), 'tax is chosen on the draft');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv')), 'the invoice is issued by someone else');
select tests.ok((select subtotal = 1501.00 and tax_amount = 150.10 and total_amount = 1651.10 and tax_percent = 10 from public.invoices where id = current_setting('test.inv')::uuid), 'subtotal, tax and total are computed');
select tests.throws(format($$select public.set_invoice_tax('%s', null)$$, current_setting('test.inv')), 'tax cannot change after issue', '23514');
reset role;

-- credit note: requested by the finance officer, decided by a Super Administrator
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.request_credit_note('%s', 5000, 'too much')$$, current_setting('test.inv')), 'a credit above the outstanding is refused', '23514');
select set_config('test.cn', (select public.request_credit_note(current_setting('test.inv')::uuid, 151.10, 'Discount agreed')::text), false);
select tests.throws(format($$select public.decide_credit_note('%s', true, null)$$, current_setting('test.cn')), 'a finance officer cannot approve a credit note', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.decide_credit_note('%s', true, 'ok')$$, current_setting('test.cn')), 'a Super Administrator approves it');
select tests.ok((select credit_number ~ '^CN-[0-9]{4}-[0-9]{6}$' from public.credit_notes where id = current_setting('test.cn')::uuid), 'it is numbered');
select tests.ok((select outstanding = 1500.00 from public.receivables_summary()), 'receivables are net of the credit: 1651.10 - 151.10 = 1500.00');
select tests.throws(format($$select public.decide_credit_note('%s', true, null)$$, current_setting('test.cn')), 'a decision cannot be repeated', '23514');
reset role;

-- payment, refund
select tests.authenticate_as('verifier@stdp.test');
select set_config('test.pay', (select id::text from public.record_payment(current_setting('test.inv')::uuid, 1500, 'bank_transfer', 'UTR9', current_date)), false);
select tests.ok((select status = 'paid' from public.invoices where id = current_setting('test.inv')::uuid), 'paying the net amount settles the invoice');
select tests.throws(format($$select public.request_refund('%s', 5000, 'cash', null, 'overpaid')$$, current_setting('test.pay')), 'a refund above the payment is refused', '23514');
select set_config('test.rf', (select public.request_refund(current_setting('test.pay')::uuid, 400, 'bank_transfer', 'RF1', 'Withdrew from programme')::text), false);
select tests.throws(format($$select public.reverse_payment('%s', 'a mistake here')$$, current_setting('test.pay')), 'a payment with a refund cannot be reversed', '23514');
select tests.throws(format($$select public.decide_refund('%s', true, null)$$, current_setting('test.rf')), 'a finance officer cannot approve a refund', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.decide_refund('%s', true, null)$$, current_setting('test.rf')), 'a Super Administrator approves the refund');
select tests.ok((select status = 'part_paid' from public.invoices where id = current_setting('test.inv')::uuid), 'the invoice reopens by the refunded amount');
select tests.ok((select outstanding = 400.00 and received = 1100.00 from public.receivables_summary()), 'receivables: received 1100.00, outstanding 400.00');
reset role;

-- quotation
select tests.authenticate_as('verifier@stdp.test');
select set_config('test.q', (select id::text from public.create_quotation(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'INR', current_date + 10, null, '[{"description":"Workshop","quantity":3,"unit_amount":100}]'::jsonb)), false);
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.quotations) = 0, 'a draft quotation is not visible to the participant');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.send_quotation('%s')$$, current_setting('test.q')), 'the quotation is sent');
select tests.throws(format($$select public.convert_quotation('%s', null)$$, current_setting('test.q')), 'it cannot become an invoice before acceptance', '23514');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select quotation_number ~ '^QUO-[0-9]{4}-[0-9]{6}$' from public.quotations), 'the participant sees the numbered quotation');
select tests.lives(format($$select public.decide_quotation('%s', true)$$, current_setting('test.q')), 'and accepts it');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.convert_quotation('%s', current_date + 14)$$, current_setting('test.q')), 'the accepted quotation becomes a draft invoice');
select tests.ok((select count(*) = 1 from public.invoice_lines l join public.invoices i on i.id = l.invoice_id where i.status = 'draft' and l.description = 'Workshop'), 'with its lines');
reset role;

-- invoice from an enrolment fee
select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select public.create_invoice_from_enrolment(gen_random_uuid(), null, null)$$, 'an unknown enrolment is refused', 'P0002');
reset role;
rollback;
