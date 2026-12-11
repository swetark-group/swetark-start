-- Audit trail integrity and the access-context RPC
begin;

-- Audit captured the seed role grants
select tests.ok(
  exists (select 1 from public.audit_events where table_name = 'membership_roles' and action = 'INSERT'),
  'role assignments are written to the audit trail');

-- An admin action records the authenticated actor
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('participant@stdp.test') and r.code = 'trainer'$$,
  'org admin grants trainer role');
select tests.ok(
  exists (select 1 from public.audit_events
          where table_name = 'membership_roles' and actor_id = tests.user_id('orgadmin@stdp.test')
            and new_data ->> 'role_id' = (select id::text from public.roles where code = 'trainer')),
  'audit event records the acting administrator and is visible to them');
select tests.throws($$insert into public.audit_events (action, table_name) values ('INSERT', 'fake')$$,
  'API users cannot forge audit events', '42501');
select tests.throws($$delete from public.audit_events$$, 'API users cannot delete audit events', '42501');
reset role;

-- Even the table owner cannot rewrite history
select tests.throws($$update public.audit_events set table_name = 'tampered'$$,
  'audit events are immutable even for privileged database sessions', '42501');

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.audit_events) = 0, 'participants cannot read the audit trail');
reset role;

-- Access context: multi-role person
select tests.authenticate_as('faculty@stdp.test');
select tests.ok(
  (select jsonb_agg(r ->> 'code' order by r ->> 'code')
   from jsonb_array_elements(public.get_my_access_context() -> 'memberships' -> 0 -> 'roles') r)
  = '["faculty", "participant"]'::jsonb,
  'one identity holds participant and faculty roles in the same organisation');
select tests.ok(
  (public.get_my_access_context() -> 'memberships' -> 0 -> 'permissions') ?& array['participant.workspace.access', 'faculty.workspace.access'],
  'access context exposes both workspaces for switching');
select tests.ok(
  not ((public.get_my_access_context() -> 'memberships' -> 0 -> 'permissions') ? 'admin.workspace.access'),
  'access context does not include administration workspace for a non-admin');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(
  (public.get_my_access_context() -> 'platform_permissions') ? 'platform.administer',
  'super administrator context carries platform permissions');
reset role;

rollback;
