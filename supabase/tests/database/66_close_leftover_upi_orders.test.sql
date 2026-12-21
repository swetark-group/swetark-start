-- Leftover unpaid UPI orders are closed when the person enrols. Tests for supabase/migrations/20270143000100_close_leftover_upi_orders.sql
begin;

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('LEFT-A', 'Leftover A', 'published'), ('LEFT-B', 'Leftover B', 'published');
reset role;
select set_config('t.a', (select id::text from public.programmes where code = 'LEFT-A'), false);
select set_config('t.b', (select id::text from public.programmes where code = 'LEFT-B'), false);
select tests.authenticate_as('superadmin@stdp.test');
select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24');
select public.set_upi_trial_price(current_setting('t.a')::uuid, 20000, true);
select public.set_upi_trial_price(current_setting('t.b')::uuid, 30000, true);
select public.set_upi_trial_enabled(true);
reset role;

-- the participant starts an unpaid order for A and for B
select tests.authenticate_as('participant@stdp.test');
select set_config('t.oa', (public.upi_trial_create_order(current_setting('t.a')::uuid, '24') ->> 'id'), false);
select set_config('t.ob', (public.upi_trial_create_order(current_setting('t.b')::uuid, '24') ->> 'id'), false);
reset role;
select tests.ok((select count(*) = 2 from public.upi_trial_orders where status = 'awaiting_payment'), 'two unpaid orders are open');

-- the participant is enrolled in A another way: only the order for A is closed
select tests.lives(format($$insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  select '%s', tests.user_id('participant@stdp.test'), organisation_id, 'active' from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' limit 1$$, current_setting('t.a')), 'an enrolment in A is made');
select tests.ok((select status = 'expired' from public.upi_trial_orders where id = current_setting('t.oa')::uuid), 'the unpaid order for A is closed');
select tests.ok((select status = 'awaiting_payment' from public.upi_trial_orders where id = current_setting('t.ob')::uuid), 'the order for B is left alone');

-- an order already sent for review is never touched
update public.upi_trial_orders set status = 'pending_review', utr = '123456789012', submitted_at = now() where id = current_setting('t.ob')::uuid;
select tests.lives(format($$insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  select '%s', tests.user_id('participant@stdp.test'), organisation_id, 'requested' from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' limit 1$$, current_setting('t.b')), 'an enrolment in B is requested');
select tests.ok((select status = 'pending_review' from public.upi_trial_orders where id = current_setting('t.ob')::uuid), 'an order waiting for review stays as it is');

rollback;
