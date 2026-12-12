-- Management overview (M15) — proposed design PD-15: counts of recorded data only, scoped by permission
begin;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select * from public.management_overview()$$, 'a participant cannot open the management overview', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) from public.management_overview()) > 0, 'a super administrator receives the overview');
select tests.ok((select value from public.management_overview() where metric = 'Valid certificates') = 0, 'with nothing recorded the figures are zero, not samples');
select tests.ok((select value from public.management_overview() where metric = 'Active members') >= 7, 'member counts come from real memberships');
reset role;

-- record a few facts and see the count follow them
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
insert into public.programmes (code, name, status) values ('PRG-MGT', 'Mgmt programme', 'published');
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  select id, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active' from public.programmes where code = 'PRG-MGT';
insert into public.invoices (invoice_number, organisation_id, participant_id, currency, total_amount, status, due_on)
  values ('INV-MGT-000001', current_setting('test.org')::uuid, tests.user_id('participant@stdp.test'), 'INR', 300, 'issued', current_date - 1);

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select value from public.management_overview() where metric = 'Active enrolments') = 1, 'active enrolments follow the records');
select tests.ok((select value from public.management_overview() where section = 'Finance (INR)' and metric = 'Outstanding') = 300, 'outstanding money is summed per currency');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select value from public.management_overview() where metric = 'Active enrolments') = 1, 'an organisation administrator sees their own organisation');
select tests.ok((select value from public.management_overview() where section = 'Finance (INR)' and metric = 'Outstanding') = 300, 'and, holding commercial access too, the money figures');
reset role;

-- an executive with management access but NO commercial access (verifier@ is given the executive role here)
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'management_executive'), null);
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select value from public.management_overview() where metric = 'Active enrolments') = 1, 'an executive sees the counts');
select tests.ok((select count(*) from public.management_overview() where section like 'Finance%') = 0, 'but no money figures without commercial access');
reset role;

select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select value from public.management_overview() where metric = 'Active enrolments') = 0, 'another organisation''s administrator sees zero for others'' enrolments');
reset role;
rollback;
