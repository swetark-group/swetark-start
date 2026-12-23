-- Phase 82: hidden developer panel (PD-17.1, proposed)
begin;
-- Before anyone is on the list: nobody is a developer, not even the super administrator.
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(not public.am_i_developer(), 'the super administrator is not a developer');
select tests.throws($$select public.developer_system_status()$$, 'the super administrator cannot read the developer status', '42501');
select tests.throws($$select public.developer_lookup_person('participant')$$, 'the super administrator cannot look people up through the developer panel', '42501');
reset role;

-- nobody can read or write the list through the API
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select * from public.developer_access$$, 'the list cannot be read through the API', '42501');
select tests.throws($$insert into public.developer_access (user_id) select id from public.profiles where email = 'superadmin@stdp.test'$$, 'the super administrator cannot add themselves', '42501');
reset role;

-- the Project Authority's approved SQL adds one account (here a synthetic participant)
insert into public.developer_access (user_id, note) select id, 'synthetic developer' from public.profiles where email = 'participant@stdp.test';

select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.am_i_developer(), 'the listed account is a developer');
select tests.ok((select count(*) from jsonb_array_elements_text(public.get_my_access_context() -> 'platform_permissions')) = (select count(*) from public.permissions where status = 'active'), 'the developer holds every active permission');
select tests.ok(private.has_permission('admin.users.read', null) and private.has_permission('students.export', (select id from public.organisations where org_code = 'DEMO-UNIVERSITY')), 'the developer passes permission checks in any organisation');
select tests.ok((select count(*) from public.organisations) >= 2, 'the developer reads every organisation');
select tests.ok((public.developer_system_status() ->> 'people')::int >= 5, 'the developer reads the system status');
select tests.ok(jsonb_array_length(public.developer_lookup_person('superadmin')) = 1, 'the developer finds a person by e-mail');
select tests.ok(exists (select 1 from jsonb_array_elements(public.developer_lookup_person('superadmin') -> 0 -> 'memberships') m, jsonb_array_elements(m -> 'roles') r where r ->> 'code' = 'super_admin'), 'the lookup shows the roles');
select tests.throws($$select public.developer_lookup_person('ab')$$, 'a search needs three characters', '22023');
select tests.ok(jsonb_array_length(public.export_student_data(null, 'xlsx') -> 'students') >= 2, 'the developer downloads student data of every organisation');
select tests.throws($$select * from public.developer_access$$, 'even the developer cannot read the list through the API', '42501');
-- separation of duties still holds: nobody changes their own roles
select tests.ok(not private.can_assign_role((select id from public.organisation_memberships where user_id = auth.uid() limit 1), (select id from public.roles where code = 'super_admin')), 'the developer cannot give themselves a role');
reset role;

-- others still do not see developer rights
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok(not public.am_i_developer(), 'an organisation administrator is not a developer');
select tests.ok(not private.has_permission('admin.settings.manage', null), 'other accounts gain nothing');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(not public.am_i_developer(), 'the super administrator is still not a developer');
select tests.throws($$select public.developer_system_status()$$, 'and still cannot use the developer functions', '42501');
reset role;

-- a switched-off or inactive account loses everything at once
update public.developer_access set is_active = false;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(not public.am_i_developer(), 'switching the row off removes developer rights');
select tests.ok(not private.has_permission('admin.users.read', null), 'and every permission');
reset role;
select tests.ok((select count(*) >= 2 from public.audit_events where table_name = 'developer_access'), 'adding and switching off are in the audit trail');
rollback;
