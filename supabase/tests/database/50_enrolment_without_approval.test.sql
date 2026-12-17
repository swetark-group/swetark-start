-- Phase 68: enrolment needs no administrator approval (PD-05.2 changed)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, capacity) values ('PRG-NOAPP', 'No approval programme', 'published', 1);
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-NOAPP'), false);

-- a fee exists before anyone enrols
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 2500)$$, current_setting('test.org'), current_setting('test.prog')), 'a fee is set');
reset role;

-- the participant enrols: active at once, with the decision recorded as automatic
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'the participant enrols');
select tests.ok((select status = 'active' and decided_at is not null and decided_by is null and decision_reason like 'Enrolled automatically%' from public.enrolments where programme_id = current_setting('test.prog')::uuid), 'active at once, recorded as automatic');
reset role;

-- the draft invoice (PD-13.7) is created at the same moment, for the fee
select tests.ok((select count(*) = 1 from public.invoices where enrolment_id = (select id from public.enrolments where programme_id = current_setting('test.prog')::uuid) and status = 'draft'), 'a draft invoice came with the enrolment');
select tests.ok(not exists (select 1 from public.notifications where kind = 'enrolment.requested'), 'no approval request was sent to administrators');

-- the programme has one place, so it is now full
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'a full programme refuses the next person', '23514');
reset role;

-- a person whose profile is not approved still cannot enrol
update public.profiles set approval_status = 'pending' where id = tests.user_id('unistudent@stdp.test');
update public.programmes set capacity = null where id = current_setting('test.prog')::uuid;
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'an unapproved profile still cannot enrol', '42501');
reset role;
rollback;
