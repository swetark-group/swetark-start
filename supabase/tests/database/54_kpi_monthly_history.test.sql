-- Phase 72: the actual monthly history a forecast is built from — proposed design PD-15.8
begin;
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.org', (select id::text from public.organisations order by created_at limit 1), false);
reset role;

-- a new organisation has no complete month yet
set local session_replication_role = replica;   -- the creation date is protected by a trigger, which this test must step around
update public.organisations set created_at = now() where id = current_setting('test.org')::uuid;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 0 from public.kpi_monthly_history(current_setting('test.org')::uuid, 'members_joined', 12)), 'an organisation created this month has no complete month of history');
reset role;

-- an organisation created 8 months ago has up to 8 complete months, never months before it existed
update public.organisations set created_at = date_trunc('month', now()) - interval '8 months' + interval '3 days' where id = current_setting('test.org')::uuid;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 8 from public.kpi_monthly_history(current_setting('test.org')::uuid, 'members_joined', 24)), 'eight complete months of history');
select tests.ok((select count(*) = 3 from public.kpi_monthly_history(current_setting('test.org')::uuid, 'members_joined', 3)), 'only the last 3 months when 3 are asked for');
select tests.ok((select max(month_start) = (date_trunc('month', current_date) - interval '1 month')::date from public.kpi_monthly_history(current_setting('test.org')::uuid, 'members_joined', 24)), 'the current, unfinished month is not included');
select tests.ok((select bool_and(h.value = private.kpi_measure_value(current_setting('test.org')::uuid, 'members_joined', h.month_start, (h.month_start + interval '1 month' - interval '1 day')::date)) from public.kpi_monthly_history(current_setting('test.org')::uuid, 'members_joined', 24) h), 'each month is the same count the scorecard uses');

-- validation and permission
select tests.throws(format($$select * from public.kpi_monthly_history('%s', 'bogus', 6)$$, current_setting('test.org')), 'an unknown measure is refused', '22023');
select tests.throws(format($$select * from public.kpi_monthly_history('%s', 'members_joined', 2)$$, current_setting('test.org')), 'fewer than 3 months is refused', '22023');
select tests.throws(format($$select * from public.kpi_monthly_history('%s', 'members_joined', 25)$$, current_setting('test.org')), 'more than 24 months is refused', '22023');
select tests.throws($$select * from public.kpi_monthly_history('00000000-0000-0000-0000-000000000000', 'members_joined', 6)$$, 'an unknown organisation is refused', 'P0002');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select * from public.kpi_monthly_history('%s', 'members_joined', 6)$$, current_setting('test.org')), 'a participant cannot read the history', '42501');
reset role;
rollback;
