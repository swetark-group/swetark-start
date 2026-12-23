-- Phase 80: automatic daily progress snapshots (PD-10.7)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-S', 'Snapshot programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Snapshot course', 1 from public.programmes where code = 'PRG-S';
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-S'), false);
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;

select tests.ok((select count(*) = 1 from public.background_jobs where job_key = 'progress_snapshots' and enabled = false), 'the job exists and starts switched off');

set role service_role;
select set_config('t.r1', public.progress_snapshots_run_due()::text, false);
select set_config('t.r2', public.progress_snapshots_run_due()::text, false);
reset role;
select tests.ok((current_setting('t.r1')::jsonb ->> 'made')::integer >= 1, 'the first run saves a snapshot for the new enrolment');
select tests.ok((select count(*) = 1 from public.progress_snapshots s join public.enrolments e on e.id = s.enrolment_id where e.programme_id = current_setting('test.prog')::uuid and s.taken_on = current_date), 'one snapshot for that enrolment today');
select tests.ok((current_setting('t.r2')::jsonb ->> 'made')::integer = 0, 'a second run the same day saves nothing');

-- the administrator button after the job adds nothing either
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.take_progress_snapshot() = 0, 'the manual button after the job adds nothing');
select tests.throws($$select public.progress_snapshots_run_due()$$, 'a signed-in person cannot call the daily run', '42501');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.progress_snapshots_run_due()$$, 'a participant cannot call the daily run', '42501');
reset role;
rollback;
