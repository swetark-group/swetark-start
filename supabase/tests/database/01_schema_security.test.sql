-- Schema-level security invariants
begin;

select tests.ok(
  not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'every table in public has Row Level Security enabled');

select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'
  ),
  'anon has no table privileges in public');

select tests.ok(
  not exists (
    select 1 from information_schema.role_column_grants
    where grantee = 'authenticated' and table_schema = 'public' and table_name = 'profiles'
      and privilege_type = 'UPDATE' and column_name in ('account_status', 'stdp_id', 'id', 'email')
  ),
  'authenticated cannot update privileged profile columns (account_status, stdp_id, id, email)');

select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
      and table_name = 'audit_events' and privilege_type <> 'SELECT'
  ),
  'authenticated can only SELECT audit_events');

select tests.ok(
  not exists (
    select 1 from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
      and privilege_type = 'DELETE'
  ),
  'authenticated has no DELETE privilege on any public table');

select tests.ok((select count(*) from public.roles) = 24, '24 roles from Master Instruction §7 are catalogued');
select tests.ok(
  (select count(*) from public.role_permissions rp join public.roles r on r.id = rp.role_id where r.code = 'super_admin')
  = (select count(*) from public.permissions),
  'super_admin holds every permission');
select tests.ok(
  not exists (select 1 from public.role_permissions rp
              join public.roles r on r.id = rp.role_id
              join public.permissions p on p.id = rp.permission_id
              where r.code = 'group_admin' and p.code in ('platform.administer', 'platform.roles.assign')),
  'group_admin cannot administer platform or assign platform roles');

select tests.ok(
  (select count(*) from storage.buckets where id in ('participant-documents', 'profile-photos', 'organisation-documents') and public = false) = 3,
  'all three STDP storage buckets exist and are private');

select tests.ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  ),
  'every SECURITY DEFINER function pins search_path');

select tests.ok(
  not has_function_privilege('authenticated', 'private.bootstrap_super_admin(text)', 'execute')
  and not has_function_privilege('anon', 'private.bootstrap_super_admin(text)', 'execute'),
  'bootstrap_super_admin is not executable by API roles');

rollback;
