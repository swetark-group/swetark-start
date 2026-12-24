-- Phase 59 (changed in Phase 83): no "waiting for approval" notice any more, because profiles are not approved by an administrator
begin;
reset role;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'newperson@stdp.test', '', now(), '{"full_name":"New Person"}', now(), now());
select tests.ok((select count(*) = 0 from public.notifications where kind = 'profile.pending'), 'no approval notice is sent for a new person');
select tests.ok((select cardinality(private.profile_missing('00000000-0000-4000-8000-0000000000a1')) = 4 from (select 1) x), 'a new person still has to give photo, country, city and mobile (the name and e-mail come from sign-up)');
rollback;
