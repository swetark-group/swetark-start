-- =============================================================================
-- STDP synthetic seed data — LOCAL DEVELOPMENT AND TESTING ONLY
--
-- Every person, organisation and e-mail below is fictitious. The .test domain
-- is reserved (RFC 2606) and cannot receive mail. NEVER run against
-- production. `supabase db reset` applies this file after the migrations.
--
-- Local password for every synthetic account:  Stdp-Local-Dev-2026!
-- =============================================================================

-- Additional synthetic organisation used for cross-organisation isolation tests
insert into public.organisations (id, org_code, name, organisation_type, parent_organisation_id, country_code)
select '00000000-0000-4000-a000-0000000000b1', 'DEMO-UNIVERSITY', 'Demo Partner University (synthetic)',
       'institution', o.id, 'GB'
from public.organisations o where o.org_code = 'SWETARK-GROUP';

-- Synthetic authentication identities. The on_auth_user_created trigger
-- creates each profile and the default participant membership.
with people(id, email, full_name) as (
  values
    ('00000000-0000-4000-a000-000000000001'::uuid, 'superadmin@stdp.test',   'Synthetic Super Administrator'),
    ('00000000-0000-4000-a000-000000000002'::uuid, 'orgadmin@stdp.test',     'Synthetic Organisation Administrator'),
    ('00000000-0000-4000-a000-000000000003'::uuid, 'participant@stdp.test',  'Synthetic Participant'),
    ('00000000-0000-4000-a000-000000000004'::uuid, 'faculty@stdp.test',      'Synthetic Faculty Participant'),
    ('00000000-0000-4000-a000-000000000005'::uuid, 'verifier@stdp.test',     'Synthetic Verification Officer'),
    ('00000000-0000-4000-a000-000000000006'::uuid, 'uniadmin@stdp.test',     'Synthetic University Administrator'),
    ('00000000-0000-4000-a000-000000000007'::uuid, 'unistudent@stdp.test',   'Synthetic University Student')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('Stdp-Local-Dev-2026!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', full_name, 'tour_seen', true), now(), now(), '', '', '', ''
from people;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@stdp.test';

-- Role assignments for the synthetic accounts (trusted seed context).
do $$
declare
  v_root uuid := (select id from public.organisations where org_code = 'SWETARK-GROUP');
  v_participants uuid := (select id from public.organisations where org_code = 'STDP-PARTICIPANTS');
  v_uni uuid := (select id from public.organisations where org_code = 'DEMO-UNIVERSITY');
  v_m uuid;
begin
  -- super administrator (root organisation)
  insert into public.organisation_memberships (user_id, organisation_id)
  values ('00000000-0000-4000-a000-000000000001', v_root) returning id into v_m;
  insert into public.membership_roles (membership_id, role_id)
  select v_m, id from public.roles where code = 'super_admin';

  -- organisation administrator of STDP-PARTICIPANTS (already a member via registration)
  insert into public.membership_roles (membership_id, role_id)
  select m.id, r.id from public.organisation_memberships m, public.roles r
  where m.user_id = '00000000-0000-4000-a000-000000000002' and m.organisation_id = v_participants
    and r.code = 'organisation_admin';

  -- multi-role person: participant + faculty in the same organisation
  insert into public.membership_roles (membership_id, role_id)
  select m.id, r.id from public.organisation_memberships m, public.roles r
  where m.user_id = '00000000-0000-4000-a000-000000000004' and m.organisation_id = v_participants
    and r.code = 'faculty';

  -- verification officer in STDP-PARTICIPANTS
  insert into public.membership_roles (membership_id, role_id)
  select m.id, r.id from public.organisation_memberships m, public.roles r
  where m.user_id = '00000000-0000-4000-a000-000000000005' and m.organisation_id = v_participants
    and r.code = 'verification_officer';

  -- university administrator: organisation admin of DEMO-UNIVERSITY only
  insert into public.organisation_memberships (user_id, organisation_id)
  values ('00000000-0000-4000-a000-000000000006', v_uni) returning id into v_m;
  insert into public.membership_roles (membership_id, role_id)
  select v_m, id from public.roles where code = 'organisation_admin';
  -- remove the default participant-community membership for a clean isolation case
  update public.organisation_memberships set status = 'ended'
  where user_id = '00000000-0000-4000-a000-000000000006' and organisation_id = v_participants;

  -- university student: member of DEMO-UNIVERSITY with student role
  insert into public.organisation_memberships (user_id, organisation_id)
  values ('00000000-0000-4000-a000-000000000007', v_uni) returning id into v_m;
  insert into public.membership_roles (membership_id, role_id)
  select v_m, id from public.roles where code = 'student';
end $$;

-- Synthetic accounts are treated as already approved (profile approval applies to new sign-ups).
update public.profiles set approval_status = 'approved', approval_decided_at = now(), approval_note = 'Synthetic seed account';
-- Synthetic accounts have a complete profile (photo, country, city, mobile), so the enrolment tests can enrol them.
update public.profiles
   set avatar_path = id::text || '/synthetic.png', country_code = 'IN', city = 'Synthetic City',
       phone = coalesce(phone, '+91 90000 00000');
