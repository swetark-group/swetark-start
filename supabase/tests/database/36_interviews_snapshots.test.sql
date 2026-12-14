-- PD-12.2 interviews, PD-15.4 management snapshots
begin;
insert into public.organisations (org_code, name, organisation_type, parent_organisation_id)
  select 'EMP-INT', 'Interview Employer', 'employer', id from public.organisations where is_root;
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), (select id from public.organisations where org_code = 'EMP-INT'),
  (select id from public.roles where code = 'recruiter'), null);
select set_config('test.emp', (select id::text from public.organisations where org_code = 'EMP-INT'), false);

select tests.authenticate_as('verifier@stdp.test');
insert into public.opportunities (organisation_id, title, working_mode) select current_setting('test.emp')::uuid, 'Interview role', 'remote';
update public.opportunities set status = 'open' where title = 'Interview role';
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.apply_to_opportunity((select id from public.opportunities where title = 'Interview role'))$$, 'the participant applies');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select set_config('test.app', (select id::text from public.applications limit 1), false);
select tests.throws(format($$select public.schedule_interview('%s', now() + interval '1 day', now() + interval '1 day 1 hour', 'Room', null)$$, current_setting('test.app')), 'no interview before shortlisting', '23514');
select public.decide_application(current_setting('test.app')::uuid, 'shortlisted', null);
select tests.throws(format($$select public.schedule_interview('%s', now() + interval '1 day 1 hour', now() + interval '1 day', 'Room', null)$$, current_setting('test.app')), 'the end must follow the start', '22023');
select tests.throws(format($$select public.schedule_interview('%s', now() - interval '1 day', now() - interval '23 hours', 'Room', null)$$, current_setting('test.app')), 'the time must be in the future', '23514');
select set_config('test.iv', public.schedule_interview(current_setting('test.app')::uuid, now() + interval '1 day', now() + interval '1 day 1 hour', 'Room 4', 'Bring ID')::text, false);
select tests.ok(true, 'a recruiter schedules an interview');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.interviews) = 1, 'the applicant sees it');
select tests.ok((select count(*) from public.notifications where kind = 'interview.scheduled') = 1, 'and is notified');
select tests.throws(format($$select public.cancel_interview('%s')$$, current_setting('test.iv')), 'the applicant cannot cancel it', '42501');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.interviews) = 0, 'other people do not see it');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.cancel_interview('%s')$$, current_setting('test.iv')), 'the recruiter cancels it');
select tests.throws(format($$select public.cancel_interview('%s')$$, current_setting('test.iv')), 'and not twice', '23514');
reset role;

-- snapshots
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.take_management_snapshot()$$, 'people without management access cannot snapshot', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.take_management_snapshot() > 0, 'a manager takes a snapshot');
select tests.throws($$select public.take_management_snapshot()$$, 'but not twice within a minute', '54000');
select tests.ok((select count(*) from public.management_snapshots) > 0, 'and sees their snapshot');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) from public.management_snapshots) = 0, 'snapshots are private to the person who took them');
reset role;
rollback;
