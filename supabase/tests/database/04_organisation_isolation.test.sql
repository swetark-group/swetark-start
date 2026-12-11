-- Organisation data isolation
begin;

-- University admin (DEMO-UNIVERSITY only)
select tests.authenticate_as('uniadmin@stdp.test');

select tests.ok(
  (select array_agg(org_code order by org_code) from public.organisations) = array['DEMO-UNIVERSITY'],
  'university admin sees only their own organisation');

select tests.ok(
  tests.row_count($$select 1 from public.profiles where id = tests.user_id('participant@stdp.test')$$) = 0,
  'university admin cannot read profiles of another organisation''s members');

select tests.ok(
  tests.row_count($$select 1 from public.profiles where id = tests.user_id('unistudent@stdp.test')$$) = 1,
  'university admin can read profiles of their own members');

select tests.ok(
  tests.row_count($$select 1 from public.organisation_memberships m join public.organisations o on o.id = m.organisation_id
                    where o.org_code = 'STDP-PARTICIPANTS'$$) = 0,
  'university admin cannot list memberships of another organisation');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    values (tests.membership_id('participant@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('mentor'))$$,
  'university admin cannot assign roles in another organisation', '42501');

select tests.throws(
  $$insert into public.organisation_memberships (user_id, organisation_id)
    values (tests.user_id('unistudent@stdp.test'), tests.org_id('STDP-PARTICIPANTS'))$$,
  'university admin cannot create memberships in another organisation', '42501');

select tests.throws(
  $$select public.admin_set_account_status(tests.user_id('participant@stdp.test'), 'suspended', 'cross-org attempt')$$,
  'university admin cannot suspend a person outside their organisation', '42501');

select tests.ok(
  tests.row_count($$select 1 from public.audit_events a join public.organisations o on o.id = a.organisation_id
                    where o.org_code = 'STDP-PARTICIPANTS'$$) = 0,
  'university admin cannot read another organisation''s audit events');

reset role;

-- Participant sees only self
select tests.authenticate_as('participant@stdp.test');
select tests.ok(
  (select count(*) from public.profiles) = 1,
  'participant can read only their own profile');
select tests.ok(
  (select array_agg(org_code) from public.organisations) = array['STDP-PARTICIPANTS'],
  'participant sees only organisations they belong to');
select tests.ok(
  (select count(*) from public.organisation_memberships where user_id <> auth.uid()) = 0,
  'participant cannot see other people''s memberships');
select tests.ok(
  (select count(*) from public.system_settings) = 0,
  'participant cannot read system settings');
reset role;

-- Anonymous visitor sees nothing
select tests.authenticate_anon();
select tests.throws($$select * from public.profiles$$, 'anon cannot query profiles', '42501');
select tests.throws($$select * from public.organisations$$, 'anon cannot query organisations', '42501');
select tests.throws($$select public.get_my_access_context()$$, 'anon cannot call get_my_access_context', '42501');
reset role;

-- Suspended person loses access immediately
update public.profiles set account_status = 'suspended', status_reason = 'synthetic'
where id = tests.user_id('orgadmin@stdp.test');
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok(
  tests.row_count($$select 1 from public.profiles where id = tests.user_id('participant@stdp.test')$$) = 0,
  'a suspended administrator loses all permission-based access');
select tests.ok(
  (public.get_my_access_context() -> 'memberships') = '[]'::jsonb
  and (public.get_my_access_context() ->> 'account_active')::boolean = false,
  'access context of a suspended account carries no workspaces');
reset role;

rollback;
