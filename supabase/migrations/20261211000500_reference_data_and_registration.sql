-- =============================================================================
-- STDP Migration 0005 — Reference data, self-registration and bootstrap
-- Phase 01 · Modules 01, 02, 16
--
-- Role names follow Master Instruction §7 and are SUBJECT TO RECONCILIATION
-- with the approved handovers (see docs/decisions/MASTER_DECISION_REGISTER.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Permissions catalogue (Phase 01 scope)
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('platform.administer',            'M01', 'Administer platform',             'Full platform administration authority.', true),
  ('platform.roles.assign',          'M01', 'Assign platform roles',           'Grant or revoke platform-scope roles (root organisation only).', true),
  ('admin.privileged_roles.assign',  'M01', 'Assign privileged roles',         'Grant or revoke privileged organisation roles.', true),
  ('admin.workspace.access',         'M01', 'Administration workspace',        'Open the administration workspace.', false),
  ('admin.organisations.read',       'M01', 'View organisations',              'View organisation records.', false),
  ('admin.organisations.manage',     'M01', 'Manage organisations',            'Create and update organisations.', true),
  ('admin.users.read',               'M01', 'View users',                      'View people and their memberships/roles.', false),
  ('admin.users.manage',             'M01', 'Manage user accounts',            'Suspend, reactivate or deactivate accounts.', true),
  ('admin.memberships.manage',       'M01', 'Manage memberships',              'Add people to the organisation and change membership status.', false),
  ('admin.roles.assign',             'M01', 'Assign roles',                    'Grant or revoke non-privileged organisation roles.', false),
  ('admin.settings.manage',          'M16', 'Manage system configuration',     'Change central system settings.', true),
  ('audit.read',                     'M16', 'Read audit trail',                'Read audit events.', false),
  ('audit.workspace.access',         'M16', 'Audit workspace',                 'Open the audit workspace.', false),
  ('support.workspace.access',       'M01', 'Support workspace',               'Open the support workspace.', false),
  ('participant.workspace.access',   'M02', 'Participant workspace',           'Open the participant workspace.', false),
  ('profile.self.manage',            'M02', 'Manage own profile',              'Edit own personal profile fields.', false),
  ('documents.self.manage',          'M02', 'Manage own documents',            'Upload and manage own documents.', false),
  ('documents.read',                 'M02', 'Read organisation documents',     'Read documents submitted within the organisation.', false),
  ('documents.verify',               'M02', 'Verify documents',                'Record document verification decisions.', false),
  ('documents.manage',               'M02', 'Manage organisation documents',   'Upload organisation-level documents.', false),
  ('verification.workspace.access',  'M02', 'Verification workspace',          'Open the verification workspace.', false),
  ('management.workspace.access',    'M15', 'Management workspace',            'Open the management intelligence workspace.', false),
  ('learning.workspace.access',      'M05', 'Learning administration workspace','Open the learning/programme administration workspace.', false),
  ('faculty.workspace.access',       'M06', 'Faculty workspace',               'Open the faculty workspace.', false),
  ('partner.workspace.access',       'M07', 'Institutional partner workspace', 'Open the institutional partner workspace.', false),
  ('assessment.workspace.access',    'M08', 'Assessment workspace',            'Open the assessment workspace.', false),
  ('certification.workspace.access', 'M09', 'Certification workspace',         'Open the certification workspace.', false),
  ('employer.workspace.access',      'M12', 'Employer workspace',              'Open the employer workspace.', false),
  ('commercial.workspace.access',    'M13', 'Commercial workspace',            'Open the commercial workspace.', true),
  ('finance.workspace.access',       'M13', 'Finance workspace',               'Open the finance workspace.', true);

-- -----------------------------------------------------------------------------
-- Roles catalogue (Master Instruction §7 — 24 user categories)
-- -----------------------------------------------------------------------------
insert into public.roles (code, name, scope, is_privileged, default_workspace, sort_order, description) values
  ('super_admin',          'Super Administrator',             'platform',     true,  'admin',         10,  'Full platform authority. Granted only via bootstrap or by another super administrator.'),
  ('group_admin',          'Group Administrator',             'platform',     true,  'admin',         20,  'Swetark Group-wide administration across all organisations.'),
  ('organisation_admin',   'Organisation Administrator',      'organisation', true,  'admin',         30,  'Administers people, memberships and roles within one organisation.'),
  ('management_executive', 'Management and Executive User',   'organisation', false, 'management',    40,  'Management intelligence and executive dashboards.'),
  ('programme_admin',      'Programme Administrator',         'organisation', false, 'learning',      50,  'Programme administration.'),
  ('learning_admin',       'Learning Administrator',          'organisation', false, 'learning',      60,  'Learning administration.'),
  ('participant',          'Participant',                     'organisation', false, 'participant',   70,  'Programme participant (default role on registration).'),
  ('student',              'Student',                         'organisation', false, 'participant',   80,  'Student participant category.'),
  ('professional',         'Professional',                    'organisation', false, 'participant',   90,  'Working professional participant category.'),
  ('faculty',              'Faculty',                         'organisation', false, 'faculty',       100, 'Faculty member.'),
  ('trainer',              'Trainer',                         'organisation', false, 'faculty',       110, 'Trainer.'),
  ('master_trainer',       'Master Trainer',                  'organisation', false, 'faculty',       120, 'Master Trainer (Handover 03 §6H — Train-the-Trainer).'),
  ('mentor',               'Mentor',                          'organisation', false, 'faculty',       130, 'Mentor.'),
  ('assessor',             'Assessor',                        'organisation', false, 'assessment',    140, 'Assessor.'),
  ('examiner',             'Examiner',                        'organisation', false, 'assessment',    150, 'Examiner.'),
  ('verification_officer', 'Verification Officer',            'organisation', false, 'verification',  160, 'Reviews and verifies submitted documents and claims.'),
  ('certification_officer','Certification Officer',           'organisation', false, 'certification', 170, 'Certification administration.'),
  ('employer',             'Employer',                        'organisation', false, 'employer',      180, 'Employer user.'),
  ('recruiter',            'Recruiter',                       'organisation', false, 'employer',      190, 'Recruiter user.'),
  ('institutional_partner','Institutional Partner',           'organisation', false, 'partner',       200, 'Institutional / knowledge partner user (Handover 03 §6I).'),
  ('commercial_admin',     'Commercial Administrator',        'organisation', true,  'commercial',    210, 'Commercial administration (Handover 03 §14J).'),
  ('finance_officer',      'Finance Officer',                 'organisation', true,  'finance',       220, 'Finance operations (Handover 03 §14J).'),
  ('auditor',              'Auditor',                         'organisation', false, 'audit',         230, 'Read-only audit access.'),
  ('support_admin',        'Support Administrator',           'organisation', false, 'support',       240, 'User support (read-only people view in Phase 01).');

update public.roles set reconciliation_note =
  'Role name and permission set are provisional (Master Instruction §7) pending reconciliation with approved handovers.';

-- Role → permission mapping
with mapping(role_code, permission_code) as (
  values
  -- super administrator: every permission
  ('super_admin', '*'),
  -- group administrator: everything except platform-role assignment
  ('group_admin', '*-platform'),
  ('organisation_admin', 'admin.workspace.access'),
  ('organisation_admin', 'admin.organisations.read'),
  ('organisation_admin', 'admin.users.read'),
  ('organisation_admin', 'admin.users.manage'),
  ('organisation_admin', 'admin.memberships.manage'),
  ('organisation_admin', 'admin.roles.assign'),
  ('organisation_admin', 'audit.read'),
  ('organisation_admin', 'documents.read'),
  ('management_executive', 'management.workspace.access'),
  ('management_executive', 'admin.organisations.read'),
  ('programme_admin', 'learning.workspace.access'),
  ('programme_admin', 'admin.users.read'),
  ('learning_admin', 'learning.workspace.access'),
  ('learning_admin', 'admin.users.read'),
  ('participant', 'participant.workspace.access'),
  ('participant', 'profile.self.manage'),
  ('participant', 'documents.self.manage'),
  ('student', 'participant.workspace.access'),
  ('student', 'profile.self.manage'),
  ('student', 'documents.self.manage'),
  ('professional', 'participant.workspace.access'),
  ('professional', 'profile.self.manage'),
  ('professional', 'documents.self.manage'),
  ('faculty', 'faculty.workspace.access'),
  ('faculty', 'profile.self.manage'),
  ('trainer', 'faculty.workspace.access'),
  ('trainer', 'profile.self.manage'),
  ('master_trainer', 'faculty.workspace.access'),
  ('master_trainer', 'profile.self.manage'),
  ('mentor', 'faculty.workspace.access'),
  ('mentor', 'profile.self.manage'),
  ('assessor', 'assessment.workspace.access'),
  ('examiner', 'assessment.workspace.access'),
  ('verification_officer', 'verification.workspace.access'),
  ('verification_officer', 'documents.read'),
  ('verification_officer', 'documents.verify'),
  ('verification_officer', 'admin.users.read'),
  ('certification_officer', 'certification.workspace.access'),
  ('employer', 'employer.workspace.access'),
  ('recruiter', 'employer.workspace.access'),
  ('institutional_partner', 'partner.workspace.access'),
  ('commercial_admin', 'commercial.workspace.access'),
  ('finance_officer', 'finance.workspace.access'),
  ('auditor', 'audit.workspace.access'),
  ('auditor', 'audit.read'),
  ('auditor', 'admin.users.read'),
  ('auditor', 'admin.organisations.read'),
  ('support_admin', 'support.workspace.access'),
  ('support_admin', 'admin.users.read')
)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from mapping mp
join public.roles r on r.code = mp.role_code
join public.permissions p on (
  (mp.permission_code = '*')
  or (mp.permission_code = '*-platform' and p.code not in ('platform.administer', 'platform.roles.assign'))
  or (p.code = mp.permission_code)
);

-- -----------------------------------------------------------------------------
-- Foundational organisations. Names are configurable (status/name editable);
-- org_code values are permanent identifiers.
-- -----------------------------------------------------------------------------
insert into public.organisations (org_code, name, organisation_type, is_root, country_code)
values ('SWETARK-GROUP', 'Swetark Group', 'group', true, 'IN');

insert into public.organisations (org_code, name, organisation_type, parent_organisation_id, country_code)
select 'STDP-PARTICIPANTS', 'STDP Participant Community', 'academy', o.id, 'IN'
from public.organisations o where o.org_code = 'SWETARK-GROUP';

-- -----------------------------------------------------------------------------
-- Central configuration (Handover 02 §10.83–10.84)
-- -----------------------------------------------------------------------------
insert into public.system_settings (key, value, description) values
  ('registration.enabled', 'true'::jsonb,
   'Allow public self-registration of participants.'),
  ('registration.default_organisation_code', '"STDP-PARTICIPANTS"'::jsonb,
   'Organisation that self-registered people join.'),
  ('registration.default_role_code', '"participant"'::jsonb,
   'Role granted on self-registration. Must be a non-privileged organisation role.'),
  ('security.require_mfa_for_privileged_access', 'false'::jsonb,
   'When true, privileged permissions require an MFA (aal2) session. Enable once administrator MFA enrolment is live.');

-- -----------------------------------------------------------------------------
-- Self-registration: create profile + default participant membership.
-- Anything a user places in auth metadata OTHER than full_name is ignored —
-- roles can never be self-assigned through the registration form.
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_org_code text;
  v_role_code text;
  v_org_id uuid;
  v_role public.roles%rowtype;
  v_membership_id uuid;
begin
  v_full_name := nullif(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'full_name', ''),
                                             '[[:cntrl:]]', '', 'g')), '');
  if v_full_name is null then
    v_full_name := split_part(coalesce(new.email, 'New participant'), '@', 1);
  end if;
  v_full_name := left(v_full_name, 200);

  insert into public.profiles (id, full_name, email)
  values (new.id, v_full_name, new.email);

  if coalesce(private.get_setting('registration.enabled') = 'true'::jsonb, false) then
    v_org_code := private.get_setting('registration.default_organisation_code') #>> '{}';
    v_role_code := private.get_setting('registration.default_role_code') #>> '{}';

    select id into v_org_id from public.organisations
    where org_code = v_org_code and status = 'active';
    select * into v_role from public.roles where code = v_role_code and status = 'active';

    -- Safety: the default role must never be privileged or platform-scoped.
    if v_org_id is not null and v_role.id is not null
       and not v_role.is_privileged and v_role.scope = 'organisation' then
      insert into public.organisation_memberships (user_id, organisation_id)
      values (new.id, v_org_id)
      returning id into v_membership_id;

      insert into public.membership_roles (membership_id, role_id)
      values (v_membership_id, v_role.id);
    end if;
  end if;

  return new;
end;
$$;
revoke execute on function private.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Keep profile e-mail in sync with the authentication identity.
create or replace function private.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;
revoke execute on function private.sync_auth_user_email() from public, anon, authenticated;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.sync_auth_user_email();

-- -----------------------------------------------------------------------------
-- Bootstrap the FIRST super administrator. Run once by an authorised operator
-- in the Supabase SQL editor (postgres role) after that person has registered:
--     select private.bootstrap_super_admin('person@example.com');
-- Refuses to run if an active super administrator already exists.
-- Not callable through the Data API.
-- -----------------------------------------------------------------------------
create or replace function private.bootstrap_super_admin(p_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_root uuid;
  v_role uuid;
  v_membership uuid;
  v_assignment uuid;
begin
  if exists (
    select 1 from public.membership_roles mr
    join public.roles r on r.id = mr.role_id
    where r.code = 'super_admin' and mr.status = 'active'
  ) then
    raise exception 'An active super administrator already exists; use the application to grant further roles';
  end if;

  select id into v_user from public.profiles where lower(email) = lower(btrim(p_email));
  if v_user is null then
    raise exception 'No registered profile with e-mail %', p_email;
  end if;

  select id into v_root from public.organisations where is_root;
  select id into v_role from public.roles where code = 'super_admin';

  insert into public.organisation_memberships (user_id, organisation_id)
  values (v_user, v_root)
  on conflict (user_id, organisation_id) do update set status = 'active'
  returning id into v_membership;

  insert into public.membership_roles (membership_id, role_id)
  values (v_membership, v_role)
  returning id into v_assignment;

  return v_assignment;
end;
$$;
revoke execute on function private.bootstrap_super_admin(text) from public, anon, authenticated, service_role;
