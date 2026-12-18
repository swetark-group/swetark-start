-- Phase 75: scheduled exports saved inside the app (PD-16.2)
begin;
select set_config('t.dow', extract(isodow from (now() at time zone 'Asia/Kolkata')::date)::text, false);

-- a person without management access cannot make a schedule
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.create_scheduled_export('management_overview', 'weekly', 1)$$, 'a participant cannot schedule', '42501');
select tests.throws($$select public.scheduled_exports_job_on()$$, 'or read the job switch', '42501');
reset role;

-- an organisation administrator can
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.create_scheduled_export('payroll', 'weekly', 1)$$, 'an unknown report is refused', '22023');
select tests.throws($$select public.create_scheduled_export('management_overview', 'daily', 1)$$, 'so is an unknown frequency', '22023');
select tests.throws($$select public.create_scheduled_export('management_overview', 'weekly', 8)$$, 'weekday 8 is refused', '22023');
select tests.throws($$select public.create_scheduled_export('management_overview', 'monthly', 29)$$, 'and day 29 of the month', '22023');
select set_config('t.e1', public.create_scheduled_export('management_overview', 'weekly', current_setting('t.dow')::integer)::text, false);
select tests.throws(format($$select public.create_scheduled_export('management_overview', 'weekly', %s)$$, current_setting('t.dow')), 'the same schedule twice is refused', '23505');
select set_config('t.e2', public.create_scheduled_export('kpi_scorecard', 'monthly', 1)::text, false);
select set_config('t.e3', public.create_scheduled_export('geography_report', 'monthly', 2)::text, false);
select tests.ok((select count(*) = 3 from public.scheduled_exports), 'the administrator sees their three schedules');
select tests.throws($$insert into public.scheduled_exports (owner_id, report, frequency, run_day) values (auth.uid(), 'geography_report', 'weekly', 1)$$, 'direct writes are not allowed', '42501');
select tests.ok(public.scheduled_exports_job_on() = false, 'the job switch is off to start with');

-- run now: a copy with the report figures
select tests.lives(format($$select public.run_scheduled_export_now('%s')$$, current_setting('t.e1')), 'run now: management overview');
select tests.lives(format($$select public.run_scheduled_export_now('%s')$$, current_setting('t.e2')), 'run now: KPI scorecard');
select tests.lives(format($$select public.run_scheduled_export_now('%s')$$, current_setting('t.e3')), 'run now: geography');
select tests.ok((select count(*) = 3 and bool_and(trigger = 'manual') from public.scheduled_export_files), 'three manual copies are saved');
select tests.ok((select row_count > 0 and jsonb_array_length(rows) = row_count and columns = '["Section","Measure","Value","Unit"]'::jsonb and title = 'Management overview'
                  from public.scheduled_export_files where report = 'management_overview'), 'the overview copy has its columns and rows');
select tests.ok((select columns ->> 0 = 'Organisation' and jsonb_array_length(columns) = 8 from public.scheduled_export_files where report = 'kpi_scorecard'), 'the KPI copy has its eight columns');
select tests.ok((select jsonb_array_length(columns) = 5 from public.scheduled_export_files where report = 'geography_report'), 'the geography copy has its five columns');
select tests.ok((select last_status = 'ok' and last_run_on is not null from public.scheduled_exports where id = current_setting('t.e1')::uuid), 'the schedule shows the last run');
reset role;

-- nobody else can see or run them, not even a Super Administrator
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) = 0 from public.scheduled_exports), 'a Super Administrator does not see another person''s schedules');
select tests.ok((select count(*) = 0 from public.scheduled_export_files), 'or their copies');
select tests.throws(format($$select public.run_scheduled_export_now('%s')$$, current_setting('t.e1')), 'or run them', '42501');
select tests.throws(format($$select public.set_scheduled_export_active('%s', false)$$, current_setting('t.e1')), 'or stop them', 'P0002');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from public.scheduled_export_files), 'a participant sees no copies');
reset role;

-- the daily run (service role): makes today's copy once, as the owner
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.set_scheduled_export_active('%s', false)$$, current_setting('t.e2')), 'a schedule can be stopped');
reset role;
update public.scheduled_exports set last_run_on = null where id = current_setting('t.e1')::uuid;
delete from public.scheduled_export_files where trigger = 'manual';
set role service_role;
select set_config('t.run1', public.scheduled_exports_run_due()::text, false);
select set_config('t.run2', public.scheduled_exports_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.run1')::jsonb ->> 'made')::integer = 1 and (current_setting('t.run1')::jsonb ->> 'failed')::integer = 0, 'the daily run made the one copy that was due');
select tests.ok((current_setting('t.run2')::jsonb ->> 'made')::integer = 0, 'a second run on the same day makes nothing');
select tests.ok((select count(*) = 1 and bool_and(trigger = 'schedule' and owner_id = tests.user_id('orgadmin@stdp.test') and report = 'management_overview') from public.scheduled_export_files), 'it belongs to the owner and is marked as scheduled');
select tests.ok((select count(*) = 0 from public.scheduled_export_files where report = 'kpi_scorecard'), 'a stopped schedule is not run');
select tests.ok(auth.uid() is null, 'the daily run stops acting as the owner when it finishes');

-- an owner who has lost access: no copy, the error is shown on the schedule
insert into public.scheduled_exports (owner_id, report, frequency, run_day) values (tests.user_id('participant@stdp.test'), 'management_overview', 'weekly', current_setting('t.dow')::integer);
set role service_role;
select set_config('t.run3', public.scheduled_exports_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.run3')::jsonb ->> 'made')::integer = 0 and (current_setting('t.run3')::jsonb ->> 'failed')::integer = 1, 'a person without access gets no copy');
select tests.ok((select last_status = 'error' and last_message like '%no longer have access%' from public.scheduled_exports where owner_id = tests.user_id('participant@stdp.test')), 'and the schedule says why');
select tests.ok((select count(*) = 0 from public.scheduled_export_files where owner_id = tests.user_id('participant@stdp.test')), 'nothing was saved for them');

-- the helpers are not callable by signed-in people
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.scheduled_exports_run_due()$$, 'the daily run cannot be called by a signed-in person', '42501');
select tests.throws($$select private.take_export(gen_random_uuid(), 'manual')$$, 'nor the copy maker', '42501');
reset role;

-- the job switch is a background job like the others
select tests.ok((select job_key = 'scheduled_exports' and not enabled from public.background_jobs where job_key = 'scheduled_exports'), 'the scheduled_exports job exists and starts off');
rollback;
