-- Ordinary users cannot grant themselves privileges; role authority is scoped
begin;

-- ---------------------------------------------------------------- participant
select tests.authenticate_as('participant@stdp.test');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m, public.roles r
    where m.user_id = auth.uid() and r.code = 'super_admin'$$,
  'participant cannot grant themselves super_admin', '42501');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m, public.roles r
    where m.user_id = auth.uid() and r.code = 'faculty'$$,
  'participant cannot grant themselves even a non-privileged role', '42501');

select tests.throws(
  $$update public.profiles set account_status = 'active' where id = auth.uid()$$,
  'participant cannot write account_status (column privilege)', '42501');

select tests.throws(
  $$insert into public.organisation_memberships (user_id, organisation_id)
    values (auth.uid(), tests.org_id('SWETARK-GROUP'))$$,
  'participant cannot add themselves to the root organisation');

select tests.throws(
  $$update public.role_permissions set role_id = role_id$$,
  'participant cannot modify the role-permission catalogue', '42501');

select tests.throws(
  $$insert into public.roles (code, name, default_workspace) values ('hacker', 'Hacker', 'admin')$$,
  'participant cannot create roles', '42501');

select tests.ok(
  tests.affected($$update public.system_settings set value = '"super_admin"' where key = 'registration.default_role_code'$$) = 0,
  'participant cannot change system settings (RLS filters the update to zero rows)');

select tests.throws(
  $$select public.admin_set_account_status(tests.user_id('orgadmin@stdp.test'), 'suspended', 'malicious attempt')$$,
  'participant cannot suspend another account', '42501');

select tests.ok(
  tests.affected($$update public.profiles set full_name = 'Renamed Synthetic Participant' where id = auth.uid()$$) = 1,
  'participant can update their own non-privileged profile fields');

select tests.ok(
  tests.affected($$update public.profiles set full_name = 'X' where id = tests.user_id('orgadmin@stdp.test')$$) = 0,
  'participant cannot update another person''s profile');

reset role;

-- ------------------------------------------------------- organisation admin
select tests.authenticate_as('orgadmin@stdp.test');

select tests.ok(
  tests.affected($$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('participant@stdp.test') and r.code = 'mentor'$$) = 1,
  'organisation admin can grant a non-privileged role to another member of their organisation');

select tests.ok(
  (select granted_by from public.membership_roles mr join public.roles r on r.id = mr.role_id
   where r.code = 'mentor' and mr.status = 'active' limit 1) = tests.user_id('orgadmin@stdp.test'),
  'granted_by is recorded from the authenticated session, not client input');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m, public.roles r
    where m.user_id = auth.uid() and r.code = 'faculty'$$,
  'organisation admin cannot grant roles to themselves (separation of duties)', '42501');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('participant@stdp.test') and r.code = 'organisation_admin'$$,
  'organisation admin cannot grant a privileged role', '42501');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('participant@stdp.test') and r.code = 'super_admin'$$,
  'organisation admin cannot grant a platform role', '42501');

select tests.throws(
  $$insert into public.organisations (org_code, name) values ('ROGUE-ORG', 'Rogue organisation')$$,
  'organisation admin cannot create organisations', '42501');

select tests.ok(
  (public.admin_set_account_status(tests.user_id('participant@stdp.test'), 'suspended', 'Synthetic test suspension')).account_status = 'suspended',
  'organisation admin can suspend a member of their organisation (with reason)');

select tests.throws(
  $$select public.admin_set_account_status(auth.uid(), 'active', 'self change attempt')$$,
  'nobody can change their own account status', '42501');

-- Revocation is recorded, not deleted, and is then immutable
select tests.ok(
  tests.affected($$update public.membership_roles set status = 'revoked', revocation_reason = 'Synthetic revocation'
    where role_id = (select id from public.roles where code = 'mentor') and status = 'active'$$) = 1,
  'organisation admin can revoke a role they are authorised to grant');
select tests.throws(
  $$update public.membership_roles set status = 'active'
    where role_id = (select id from public.roles where code = 'mentor')$$,
  'revoked role assignments are immutable', '42501');
select tests.throws(
  $$delete from public.membership_roles$$,
  'role assignments cannot be deleted', '42501');

reset role;

-- --------------------------------------------------------- super administrator
select tests.authenticate_as('superadmin@stdp.test');

select tests.ok(
  tests.affected($$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('faculty@stdp.test') and r.code = 'organisation_admin'$$) = 1,
  'super admin can grant a privileged organisation role');

select tests.throws(
  $$insert into public.membership_roles (membership_id, role_id)
    select m.id, r.id from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id and o.org_code = 'STDP-PARTICIPANTS'
    cross join public.roles r
    where m.user_id = tests.user_id('faculty@stdp.test') and r.code = 'group_admin'$$,
  'platform roles can only be held through the root organisation', '42501');

-- MFA requirement for privileged permissions (switch is off by default)
reset role;
update public.system_settings set value = 'true' where key = 'security.require_mfa_for_privileged_access';
select tests.authenticate_as('superadmin@stdp.test', 'aal1');
select tests.ok(not private.has_platform_permission('platform.administer'),
  'with MFA required, an aal1 session loses privileged permissions');
select tests.ok(private.has_platform_permission('admin.users.read'),
  'with MFA required, an aal1 session keeps non-privileged permissions');
reset role;
select tests.authenticate_as('superadmin@stdp.test', 'aal2');
select tests.ok(private.has_platform_permission('platform.administer'),
  'with MFA required, an aal2 session holds privileged permissions');

reset role;
rollback;
