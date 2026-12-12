-- Administrable configuration (10.83/10.84) and foreign-key index coverage
begin;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  $$select public.admin_set_setting('registration.enabled', 'false'::jsonb, 'Pause registration during maintenance')$$,
  'a platform administrator can change a setting with a reason');
select tests.ok(
  (select value from public.system_settings where key = 'registration.enabled') = 'false'::jsonb,
  'the new value is stored');
select tests.ok(
  exists (select 1 from public.audit_events
          where table_name = 'system_settings' and record_id = 'registration.enabled'
            and change_reason = 'Pause registration during maintenance'
            and new_data -> 'value' = 'false'::jsonb),
  'the change and its reason are in the audit trail');
select tests.throws(
  $$select public.admin_set_setting('registration.enabled', 'true'::jsonb, 'no')$$,
  'a reason of at least 5 characters is required', '22023');
select tests.throws(
  $$select public.admin_set_setting('registration.enabled', '"yes"'::jsonb, 'Wrong type on purpose')$$,
  'a value of the wrong type is refused', '22023');
select tests.throws(
  $$select public.admin_set_setting('registration.enabled', 'null'::jsonb, 'Empty value on purpose')$$,
  'an empty value is refused', '22023');
select tests.throws(
  $$select public.admin_set_setting('does.not_exist', 'true'::jsonb, 'Unknown key on purpose')$$,
  'an unknown setting is refused', 'P0002');
select tests.throws(
  $$update public.system_settings set value = 'true' where key = 'registration.enabled'$$,
  'settings cannot be changed by a direct update (reason would be skipped)', '42501');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(
  $$select public.admin_set_setting('registration.enabled', 'true'::jsonb, 'Not allowed to change this')$$,
  'an organisation administrator cannot change platform configuration', '42501');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(
  $$select public.admin_set_setting('registration.enabled', 'true'::jsonb, 'Not allowed to change this')$$,
  'a participant cannot change configuration', '42501');
reset role;

-- constraints apply to every write path
select tests.throws(
  $$update public.system_settings set value = '"nope"' where key = 'security.require_mfa_for_privileged_access'$$,
  'type validation also protects direct database writes', '22023');

-- every foreign-key column in public is covered by an index (advisor clean-up)
select tests.ok(
  not exists (
    select 1
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
    where c.contype = 'f' and array_length(c.conkey, 1) = 1
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and i.indisvalid and i.indpred is null and i.indkey[0] = c.conkey[1])),
  'every single-column foreign key in the public schema has a covering index');

rollback;
