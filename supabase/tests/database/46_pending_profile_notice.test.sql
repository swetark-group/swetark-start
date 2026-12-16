-- Phase 59: administrators are told when a new person registers and waits for profile approval
begin;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) from public.notifications where kind = 'profile.pending') = 0, 'no notice before anyone registers (seed accounts are approved)');
reset role;
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'newperson@stdp.test', '', now(), '{"full_name":"New Person"}', now(), now());
select tests.ok((select approval_status = 'pending' from public.profiles where id = '00000000-0000-4000-8000-0000000000a1'), 'the new profile starts pending');
select tests.ok((select count(*) from public.notifications where kind = 'profile.pending' and title like '%New Person%') >= 1, 'the administrators who may approve profiles are notified');
select tests.ok((select count(*) = 0 from public.notifications n where n.kind = 'profile.pending' and n.user_id = tests.user_id('participant@stdp.test')), 'ordinary participants are not notified');
rollback;
