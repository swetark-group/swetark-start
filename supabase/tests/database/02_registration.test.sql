-- Self-registration creates a correctly linked, non-privileged identity
begin;

-- Simulate Supabase Auth creating a user who tries to smuggle a role in metadata
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
        'newcomer@stdp.test', '{"provider":"email"}',
        '{"full_name":"  New\u0007 Comer  ","role":"super_admin","roles":["super_admin"],"is_admin":true}', now(), now());

select tests.ok(
  exists (select 1 from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  'profile is created and linked 1:1 to the auth identity');

select tests.ok(
  (select full_name from public.profiles where id = '11111111-1111-4111-8111-111111111111') = 'New Comer',
  'full_name is trimmed and stripped of control characters');

select tests.ok(
  (select stdp_id from public.profiles where id = '11111111-1111-4111-8111-111111111111') ~ '^STDP-[0-9]{8}$',
  'a permanent STDP person identifier is issued');

select tests.ok(
  (select account_status from public.profiles where id = '11111111-1111-4111-8111-111111111111') = 'active',
  'new account is active');

select tests.ok(
  (select array_agg(r.code order by r.code)
   from public.organisation_memberships m
   join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
   join public.roles r on r.id = mr.role_id
   where m.user_id = '11111111-1111-4111-8111-111111111111') = array['participant'],
  'registration grants ONLY the participant role, ignoring roles injected into metadata');

select tests.ok(
  (select o.org_code from public.organisation_memberships m join public.organisations o on o.id = m.organisation_id
   where m.user_id = '11111111-1111-4111-8111-111111111111') = 'STDP-PARTICIPANTS',
  'new participant joins the configured default organisation');

-- e-mail sync
update auth.users set email = 'renamed@stdp.test' where id = '11111111-1111-4111-8111-111111111111';
select tests.ok(
  (select email from public.profiles where id = '11111111-1111-4111-8111-111111111111') = 'renamed@stdp.test',
  'profile e-mail follows the auth identity');

-- Profiles cannot be deleted out from under history
select tests.throws(
  $$delete from auth.users where id = '11111111-1111-4111-8111-111111111111'$$,
  'auth identity with a profile cannot be hard-deleted (deactivate instead)', '23503');

-- Registration disabled → profile only, no membership
update public.system_settings set value = 'false' where key = 'registration.enabled';
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated',
        'authenticated', 'closed@stdp.test', '{}', now(), now());
select tests.ok(
  exists (select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222')
  and not exists (select 1 from public.organisation_memberships where user_id = '22222222-2222-4222-8222-222222222222'),
  'with registration disabled, no organisation membership is granted');

-- A misconfigured privileged default role is never granted
update public.system_settings set value = 'true' where key = 'registration.enabled';
update public.system_settings set value = '"super_admin"' where key = 'registration.default_role_code';
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333', 'authenticated',
        'authenticated', 'misconfig@stdp.test', '{}', now(), now());
select tests.ok(
  not exists (select 1 from public.organisation_memberships where user_id = '33333333-3333-4333-8333-333333333333'),
  'a privileged default role in configuration is refused at registration');

rollback;
