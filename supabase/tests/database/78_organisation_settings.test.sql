-- Phase 82: organisation settings (PD-01.11, proposed)
begin;
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
select set_config('test.uni', (select id::text from public.organisations where org_code = 'DEMO-UNIVERSITY'), false);

select tests.ok((select count(*) = 1 from public.permissions where code = 'admin.organisation.settings' and not is_privileged), 'the permission exists and is not privileged');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'organisation_admin', 'super_admin']
                   from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id
                  where p.code = 'admin.organisation.settings'), 'exactly three roles hold it');

select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.update_organisation_details('%s', 'X Name', null, 'IN', null, null, null, null)$$, current_setting('test.org')), 'a participant cannot edit', '42501');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select public.update_organisation_details(current_setting('test.org')::uuid, '  Renamed Org  ', 'Renamed Org Pvt Ltd', 'in', 'hello@example.test', '+91 90000 11111', 'https://example.test', 'Pune');
select tests.throws(format($$select public.update_organisation_details('%s', 'Other', null, null, null, null, null, null)$$, current_setting('test.uni')), 'an organisation administrator cannot edit another organisation', '42501');
select tests.throws(format($$select public.update_organisation_details('%s', 'A', null, null, null, null, null, null)$$, current_setting('test.org')), 'a one-letter name is refused', '22023');
select tests.throws(format($$select public.update_organisation_details('%s', 'Fine Name', null, null, 'not-an-email', null, null, null)$$, current_setting('test.org')), 'a bad e-mail is refused', '23514');
select tests.throws(format($$select public.update_organisation_details('%s', 'Fine Name', null, null, null, null, 'javascript:alert(1)', null)$$, current_setting('test.org')), 'a non-web address is refused', '23514');
reset role;

select tests.ok((select name = 'Renamed Org' and legal_name = 'Renamed Org Pvt Ltd' and country_code = 'IN' and contact_email = 'hello@example.test' and website = 'https://example.test' and address = 'Pune'
                   from public.organisations where id = current_setting('test.org')::uuid), 'the details were saved, trimmed and country upper-cased');
select tests.ok((select org_code = 'STDP-PARTICIPANTS' and status = 'active' from public.organisations where id = current_setting('test.org')::uuid), 'code and status are unchanged');
select tests.ok((select count(*) >= 1 from public.audit_events where table_name = 'organisations' and record_id = current_setting('test.org') and action = 'UPDATE'), 'the change is in the audit trail');

select tests.authenticate_as('uniadmin@stdp.test');
select tests.throws(format($$select public.update_organisation_details('%s', 'Nope', null, null, null, null, null, null)$$, current_setting('test.org')), 'the university administrator cannot edit the other organisation', '42501');
select public.update_organisation_details(current_setting('test.uni')::uuid, 'Demo University Renamed', null, null, null, null, null, null);
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select public.update_organisation_details(current_setting('test.uni')::uuid, 'Demo University', null, null, null, null, null, null);
reset role;
select tests.ok((select name = 'Demo University' from public.organisations where id = current_setting('test.uni')::uuid), 'the super administrator can edit any organisation');
rollback;
