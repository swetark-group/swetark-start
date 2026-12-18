-- M13 subscriptions (manual billing) and revenue recognition — proposed designs PD-13.11, PD-13.12
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);
select set_config('test.start', (date_trunc('month', current_date) - interval '2 months')::date::text, false);

-- a participant cannot create a subscription or read one
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.create_subscription('%s', null, 'Sneaky plan', 'INR', 100, 1, current_date, null)$$, current_setting('test.org')), 'a participant cannot create a subscription', '42501');
reset role;

-- finance officer creates one: monthly, started two months ago, amount typed in
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.create_subscription('%s', null, 'Plan', 'INR', 0, 1, current_date, null)$$, current_setting('test.org')), 'an amount of zero is refused', '23514');
select tests.throws(format($$select public.create_subscription('%s', null, 'Plan', 'INR', 100, 2, current_date, null)$$, current_setting('test.org')), 'only monthly, quarterly, half-yearly and yearly periods', '23514');
select tests.throws(format($$select public.create_subscription('%s', '%s', 'Plan', 'INR', 100, 1, current_date, null)$$, current_setting('test.org'), (select id::text from public.profiles p where not exists (select 1 from public.organisation_memberships m where m.user_id = p.id and m.organisation_id = current_setting('test.org')::uuid and m.status = 'active') limit 1)), 'the participant must belong to the organisation (or be none)', '23514');
select set_config('test.sub', (select id::text from public.create_subscription(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'Monthly coaching', 'INR', 1000, 1, current_setting('test.start')::date, null)), false);
select tests.ok((select count(*) = 3 and bool_and(invoice_id is null) from public.subscription_periods(current_setting('test.sub')::uuid)), 'three billing periods have started and none is invoiced yet');
select tests.ok((select min(period_start) = current_setting('test.start')::date from public.subscription_periods(current_setting('test.sub')::uuid)), 'the first period starts on the start date');

-- bill the first period: a draft invoice, never issued automatically
select set_config('test.inv1', (select id::text from public.create_subscription_invoice(current_setting('test.sub')::uuid, current_setting('test.start')::date, current_date + 14)), false);
select tests.ok((select status = 'draft' and invoice_number is null from public.invoices where id = current_setting('test.inv1')::uuid), 'the invoice is a draft');
select tests.ok((select count(*) = 1 and bool_and(unit_amount = 1000) from public.invoice_lines where invoice_id = current_setting('test.inv1')::uuid), 'its line carries the typed-in amount');
select tests.throws(format($$select public.create_subscription_invoice('%s', '%s', current_date + 14)$$, current_setting('test.sub'), current_setting('test.start')), 'a period is invoiced once only', '23505');
select tests.throws(format($$select public.create_subscription_invoice('%s', current_date + 40, current_date + 60)$$, current_setting('test.sub')), 'a period that has not started cannot be billed', '23514');
select tests.ok((select count(*) = 1 from public.subscription_periods(current_setting('test.sub')::uuid) where invoice_id is not null), 'the period now shows its invoice');
select tests.throws(format($$select public.clear_revenue_schedule('%s')$$, current_setting('test.inv1')), 'a subscription invoice keeps its billing period', '23514');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv1')), 'someone else issues it');
reset role;

-- revenue: the whole first month, and the first ten days of it
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select recognised_before = 0 and recognised_in_period = 1000 and deferred_at_end = 0 and method = 'Spread over the service period'
                   from public.revenue_recognition(current_setting('test.start')::date, (current_setting('test.start')::date + interval '1 month' - interval '1 day')::date) where invoice_id = current_setting('test.inv1')::uuid), 'the full month recognises the full amount');
select tests.ok((select recognised_in_period = round(1000 * 10.0 / ((current_setting('test.start')::date + interval '1 month')::date - current_setting('test.start')::date), 2)
                        and deferred_at_end = 1000 - recognised_in_period
                   from public.revenue_recognition(current_setting('test.start')::date, current_setting('test.start')::date + 9) where invoice_id = current_setting('test.inv1')::uuid), 'ten days are a day-by-day share and the rest is deferred');
select tests.ok((select recognised_before = 0 and recognised_in_period = 0 and deferred_at_end = 1000
                   from public.revenue_recognition(current_setting('test.start')::date - 30, current_setting('test.start')::date - 1) where invoice_id = current_setting('test.inv1')::uuid), 'before the service starts nothing is recognised');
select tests.ok((select recognised_before = 1000 and recognised_in_period = 0 and deferred_at_end = 0
                   from public.revenue_recognition(current_setting('test.start')::date + 40, current_setting('test.start')::date + 50) where invoice_id = current_setting('test.inv1')::uuid), 'after the service ends everything was recognised earlier');
select tests.throws($$select * from public.revenue_recognition(current_date, current_date - 1)$$, 'a period must end on or after it starts', '22023');

-- an invoice with no service period is recognised on its issue date; tax is not revenue; an approved credit reduces it in proportion
select set_config('test.org2', current_setting('test.org'), false);
select set_config('test.rate', ((select public.set_tax_rate(current_setting('test.org')::uuid, 'Test tax 10', 10))::text), false);
select set_config('test.inv2', (select id::text from public.create_invoice(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), null, 'INR', current_date + 30, '[{"description":"One-off","quantity":1,"unit_amount":500}]'::jsonb)), false);
select tests.lives(format($$select public.set_invoice_tax('%s', '%s')$$, current_setting('test.inv2'), current_setting('test.rate')), 'tax chosen');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.issue_invoice('%s')$$, current_setting('test.inv2')), 'issued: 500 + 50 tax = 550');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select basis = 500 and method = 'On the issue date' and recognised_in_period = 500 and deferred_at_end = 0
                   from public.revenue_recognition(current_date, current_date) where invoice_id = current_setting('test.inv2')::uuid), 'a one-off invoice is recognised on the issue date, without tax');
select tests.ok((select recognised_before = 500 and recognised_in_period = 0 from public.revenue_recognition(current_date + 1, current_date + 2) where invoice_id = current_setting('test.inv2')::uuid), 'and not again later');
select set_config('test.cn', (select public.request_credit_note(current_setting('test.inv2')::uuid, 55, 'Ten percent goodwill')::text), false);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.decide_credit_note('%s', true, 'ok')$$, current_setting('test.cn')), 'a credit of 55 (10 percent of 550) is approved');
select tests.ok((select basis = 450 from public.revenue_recognition(current_date, current_date) where invoice_id = current_setting('test.inv2')::uuid), 'the net revenue falls in proportion: 500 x 90 percent = 450');
reset role;

-- a service period can be set on any invoice, and cleared again
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.set_revenue_schedule('%s', current_date, current_date - 1)$$, current_setting('test.inv2')), 'a service period must end on or after it starts', '22023');
select tests.lives(format($$select public.set_revenue_schedule('%s', current_date, current_date + 8)$$, current_setting('test.inv2')), 'a nine-day service period is set');
select tests.ok((select method = 'Spread over the service period' and recognised_in_period = 100 and deferred_at_end = 350 from public.revenue_recognition(current_date, current_date + 1) where invoice_id = current_setting('test.inv2')::uuid), 'two of nine days: 450 x 2 / 9 = 100, 350 deferred');
select tests.lives(format($$select public.clear_revenue_schedule('%s')$$, current_setting('test.inv2')), 'it can be cleared');
select tests.ok((select method = 'On the issue date' from public.revenue_recognition(current_date, current_date) where invoice_id = current_setting('test.inv2')::uuid), 'back to the issue date');

-- cancelling stops new periods
select tests.throws(format($$select public.cancel_subscription('%s', 'no')$$, current_setting('test.sub')), 'a reason is needed', '22023');
select tests.lives(format($$select public.cancel_subscription('%s', 'Customer stopped coaching')$$, current_setting('test.sub')), 'the subscription is cancelled');
select tests.throws(format($$select public.cancel_subscription('%s', 'Again please')$$, current_setting('test.sub')), 'it cannot be cancelled twice', '23514');
select tests.throws(format($$select public.create_subscription_invoice('%s', (select (min(period_start) + interval '1 month')::date from public.subscription_periods('%s')), current_date + 14)$$, current_setting('test.sub'), current_setting('test.sub')), 'a cancelled subscription cannot be billed', '23514');
reset role;

-- others see nothing
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from public.subscriptions), 'a participant sees no subscriptions');
select tests.ok((select count(*) = 0 from public.revenue_recognition(current_date - 90, current_date + 90)), 'and no revenue report rows');
select tests.throws(format($$select * from public.subscription_periods('%s')$$, current_setting('test.sub')), 'and cannot list periods', '42501');
reset role;
rollback;
