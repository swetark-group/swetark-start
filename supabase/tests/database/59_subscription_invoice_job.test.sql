-- Phase 77: automatic draft invoices for subscriptions (PD-13.14)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('verifier@stdp.test');
-- A starts today (its first period is waiting), B started two months ago (its first periods are in the past), C is never made automatic
select set_config('test.a', (select id::text from public.create_subscription(current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'Plan A', 'INR', 500, 1, current_date, null)), false);
select set_config('test.b', (select id::text from public.create_subscription(current_setting('test.org')::uuid, null, 'Plan B', 'INR', 700, 1, (date_trunc('month', current_date) - interval '2 months')::date, null)), false);
select set_config('test.c', (select id::text from public.create_subscription(current_setting('test.org')::uuid, null, 'Plan C', 'INR', 900, 1, current_date, null)), false);
select tests.throws(format($$select public.set_subscription_auto_invoice('%s', true, 200)$$, current_setting('test.a')), 'days to pay above 120 are refused', '22023');
select tests.throws(format($$select public.set_subscription_auto_invoice('%s', true, null)$$, current_setting('test.a')), 'days to pay are required', '22023');
select tests.lives(format($$select public.set_subscription_auto_invoice('%s', true, 14)$$, current_setting('test.a')), 'A is switched to automatic');
select tests.lives(format($$select public.set_subscription_auto_invoice('%s', true, 30)$$, current_setting('test.b')), 'B is switched to automatic');
select tests.ok((select auto_invoice and auto_due_days = 14 and auto_from = current_date and auto_by = auth.uid() from public.subscriptions where id = current_setting('test.a')::uuid), 'A remembers the days, the start day and who switched it');
reset role;

-- a participant and a person from outside finance cannot switch one
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_subscription_auto_invoice('%s', true, 14)$$, current_setting('test.c')), 'a participant cannot switch a subscription to automatic', '42501');
select tests.throws($$select public.subscription_invoices_due_count()$$, 'or read the waiting count', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.subscription_invoices_due_count() = 1, 'only A has a period waiting (B''s earlier periods are never back-filled)');
reset role;

-- the daily run
set role service_role;
select set_config('t.r1', public.subscription_invoices_run_due()::text, false);
select set_config('t.r2', public.subscription_invoices_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r1')::jsonb ->> 'made')::integer = 1 and (current_setting('t.r1')::jsonb ->> 'failed')::integer = 0, 'the run drafted one invoice');
select tests.ok((current_setting('t.r2')::jsonb ->> 'made')::integer = 0, 'a second run drafts nothing');
select tests.ok((select count(*) = 1 from public.subscription_invoices where subscription_id = current_setting('test.a')::uuid), 'A has one invoiced period');
select tests.ok((select count(*) = 0 from public.subscription_invoices where subscription_id in (current_setting('test.b')::uuid, current_setting('test.c')::uuid)), 'B and C have none');
select tests.ok((select i.status = 'draft' and i.invoice_number is null and i.due_on = current_date + 14 and i.created_by = tests.user_id('verifier@stdp.test')
                   from public.subscription_invoices si join public.invoices i on i.id = si.invoice_id where si.subscription_id = current_setting('test.a')::uuid), 'it is a draft, due in 14 days, made as the person who switched A on');
select tests.ok((select auto_last_status = 'ok' from public.subscriptions where id = current_setting('test.a')::uuid), 'A shows the run');
select tests.ok(auth.uid() is null, 'the run stops acting as that person when it finishes');

-- the person has lost the finance role: no draft, the subscription shows why
update public.subscriptions set auto_by = tests.user_id('participant@stdp.test') where id = current_setting('test.b')::uuid;
update public.subscriptions set starts_on = current_date, auto_from = current_date where id = current_setting('test.b')::uuid;
set role service_role;
select set_config('t.r3', public.subscription_invoices_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r3')::jsonb ->> 'made')::integer = 0 and (current_setting('t.r3')::jsonb ->> 'failed')::integer = 1, 'no draft for a person without access');
select tests.ok((select auto_last_status = 'error' and char_length(auto_last_message) > 0 from public.subscriptions where id = current_setting('test.b')::uuid), 'and the subscription says why');

-- switching off stops it; a cancelled subscription is skipped
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_subscription_auto_invoice('%s', false, null)$$, current_setting('test.b')), 'B is switched off');
select tests.lives(format($$select public.set_subscription_auto_invoice('%s', true, 10)$$, current_setting('test.c')), 'C is switched on');
select tests.lives(format($$select public.cancel_subscription('%s', 'Customer left the plan')$$, current_setting('test.c')), 'C is then cancelled');
select tests.throws(format($$select public.set_subscription_auto_invoice('%s', true, 10)$$, current_setting('test.c')), 'a cancelled subscription cannot be switched on', '23514');
reset role;
set role service_role;
select set_config('t.r4', public.subscription_invoices_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r4')::jsonb ->> 'made')::integer = 0 and (current_setting('t.r4')::jsonb ->> 'failed')::integer = 0, 'switched-off and cancelled subscriptions are skipped');

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.subscription_invoices_run_due()$$, 'a signed-in person cannot call the daily run', '42501');
reset role;
select tests.ok((select job_key = 'subscription_invoices' and not enabled from public.background_jobs where job_key = 'subscription_invoices'), 'the job exists and starts off');
rollback;
