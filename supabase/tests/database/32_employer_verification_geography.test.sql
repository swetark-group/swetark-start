-- M03 employer verification (PD-03.8) and geography report (PD-03.9)
begin;
insert into public.organisations (org_code, name, organisation_type, parent_organisation_id)
  select 'EMP-V1', 'Verifier Employer', 'employer', id from public.organisations where is_root;
insert into public.organisations (org_code, name, organisation_type, parent_organisation_id)
  select 'EMP-V2', 'Other Verifier Employer', 'employer', id from public.organisations where is_root;
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), (select id from public.organisations where org_code = 'EMP-V1'),
  (select id from public.roles where code = 'employer'), null);
select set_config('test.e1', (select id::text from public.organisations where org_code = 'EMP-V1'), false),
       set_config('test.e2', (select id::text from public.organisations where org_code = 'EMP-V2'), false),
       set_config('test.uni', (select id::text from public.organisations where org_code = 'DEMO-UNIVERSITY'), false);

select tests.authenticate_as('participant@stdp.test');
select set_config('test.entry', (select id::text from public.add_passport_entry('employment', 'Analyst', 'Verifier Employer', 'Full time', 'Pune', '2022-01-01', null, null, null, null)), false);
select tests.throws(format($$select public.request_employer_verification('%s', '%s')$$, current_setting('test.entry'), current_setting('test.uni')), 'a request must name an employer organisation', '23514');
select tests.lives(format($$select public.request_employer_verification('%s', '%s')$$, current_setting('test.entry'), current_setting('test.e1')), 'the participant asks an employer to confirm an entry');
select tests.throws(format($$select public.request_employer_verification('%s', '%s')$$, current_setting('test.entry'), current_setting('test.e1')), 'a second open request to the same employer is refused', '23505');
select set_config('test.req', (select id::text from public.employer_verification_requests limit 1), false);
select tests.ok((select count(*) from public.employer_verification_requests) = 1, 'the participant sees their own request');
reset role;

select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) from public.employer_verification_requests) = 0, 'another person cannot read the request');
select tests.ok((select count(*) from public.employer_verification_inbox()) = 0, 'and sees nothing in the employer inbox');
select tests.throws(format($$select public.decide_employer_verification('%s', true, null)$$, current_setting('test.req')), 'nor can they decide it', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(title = 'Analyst') from public.employer_verification_inbox()), 'the employer user sees the request addressed to their organisation');
select tests.throws(format($$select public.decide_employer_verification('%s', false, 'no')$$, current_setting('test.req')), 'a dispute needs a reason', '22023');
select tests.lives(format($$select public.decide_employer_verification('%s', true, null)$$, current_setting('test.req')), 'the employer confirms');
select tests.throws(format($$select public.decide_employer_verification('%s', true, null)$$, current_setting('test.req')), 'a decision cannot be repeated', '23514');
reset role;

select tests.ok((select count(*) = 1 and bool_and(outcome = 'verified') from public.passport_verifications where level = 'employer_verified'), 'an employer-verified passport verification is recorded');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select status = 'confirmed' from public.employer_verification_requests where id = current_setting('test.req')::uuid), 'the participant sees it confirmed');
reset role;

-- geography
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.set_my_location('India', 'x')$$, 'a country must be a two-letter code', '22023');
select tests.lives($$select public.set_my_location('in', 'Maharashtra')$$, 'a participant sets their own country and region');
select tests.throws($$select * from public.geography_report()$$, 'a participant cannot read the report', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) > 0 from public.geography_report()), 'an administrator reads the report');
select tests.ok((select bool_and(hidden = (participants is null) and (not hidden or (skills is null and certificates is null))) from public.geography_report()), 'groups of fewer than 3 people hide every count');
select tests.ok((select not exists (select 1 from public.geography_report() where participants is not null and participants < 3)), 'no visible group is smaller than 3');
reset role;
rollback;
