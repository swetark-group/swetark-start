-- =============================================================================
-- STDP Migration 0002 — Identity, organisations, roles, permissions, memberships
-- Phase 01 · Modules 01 (Administration) and 16 (Governance)
--
-- Design principle (Master Instruction §7): ONE authentication identity per
-- person (auth.users) → ONE profile → MANY organisation memberships → MANY
-- roles per membership. Roles never live in client-editable metadata.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Permanent human-readable STDP identifier for every person (Skill Passport
-- permanent identity — Handover 01 §6.1, Module 03). Never reused.
-- -----------------------------------------------------------------------------
create sequence private.stdp_person_number_seq start with 1 increment by 1 no cycle;

create or replace function private.next_stdp_person_id()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select 'STDP-' || lpad(nextval('private.stdp_person_number_seq')::text, 8, '0');
$$;
revoke execute on function private.next_stdp_person_id() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Organisations (multi-organisation / multi-institution segregation)
-- -----------------------------------------------------------------------------
create table public.organisations (
  id                      uuid primary key default gen_random_uuid(),
  org_code                text not null unique
                            check (org_code ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  name                    text not null check (char_length(name) between 2 and 200),
  legal_name              text check (legal_name is null or char_length(legal_name) <= 300),
  organisation_type       public.organisation_type not null default 'other',
  parent_organisation_id  uuid references public.organisations (id) on delete restrict,
  country_code            text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  is_root                 boolean not null default false,
  status                  public.record_status not null default 'active',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid references auth.users (id) on delete set null,
  updated_by              uuid references auth.users (id) on delete set null,
  constraint organisations_not_own_parent check (parent_organisation_id is distinct from id)
);
comment on table public.organisations is
  'Organisations, institutions and group entities. org_code is the permanent business identifier.';
create unique index organisations_single_root_idx on public.organisations (is_root) where is_root;
create index organisations_parent_idx on public.organisations (parent_organisation_id);

-- -----------------------------------------------------------------------------
-- Profiles — 1:1 with auth.users. Credentials stay in Supabase Auth.
-- ON DELETE RESTRICT: people are deactivated, not deleted, so history and
-- audit references survive. A governed erasure procedure is a pending
-- privacy requirement (docs/security/ACCESS_AND_AUDIT.md).
-- -----------------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete restrict,
  stdp_id         text not null unique default private.next_stdp_person_id()
                    check (stdp_id ~ '^STDP-[0-9]{8}$'),
  full_name       text not null check (char_length(btrim(full_name)) between 1 and 200),
  email           text,
  phone           text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,24}$'),
  avatar_path     text check (avatar_path is null or char_length(avatar_path) <= 500),
  account_status  public.account_status not null default 'active',
  status_reason   text check (status_reason is null or char_length(status_reason) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid references auth.users (id) on delete set null
);
comment on table public.profiles is
  'Application profile for each authenticated identity. stdp_id is the permanent person identifier.';
create index profiles_email_idx on public.profiles (lower(email));

-- -----------------------------------------------------------------------------
-- Roles (catalogue). Names subject to reconciliation with approved handovers.
-- -----------------------------------------------------------------------------
create table public.roles (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique check (code ~ '^[a-z][a-z0-9_]{1,62}$'),
  name                 text not null check (char_length(name) between 2 and 120),
  description          text,
  scope                public.role_scope not null default 'organisation',
  is_privileged        boolean not null default false,
  is_system            boolean not null default true,
  default_workspace    text not null check (default_workspace ~ '^[a-z][a-z0-9_]*$'),
  sort_order           integer not null default 100,
  status               public.record_status not null default 'active',
  reconciliation_note  text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references auth.users (id) on delete set null,
  updated_by           uuid references auth.users (id) on delete set null
);
comment on column public.roles.is_privileged is
  'Privileged roles can only be granted by holders of admin.privileged_roles.assign (platform level).';

-- -----------------------------------------------------------------------------
-- Permissions (catalogue). code = <area>.<object>.<action>
-- -----------------------------------------------------------------------------
create table public.permissions (
  id             uuid primary key default gen_random_uuid(),
  code           text not null unique check (code ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  module_code    text not null check (module_code ~ '^M[0-9]{2}$'),
  name           text not null,
  description    text,
  is_privileged  boolean not null default false,
  status         public.record_status not null default 'active',
  created_at     timestamptz not null default now()
);
comment on column public.permissions.is_privileged is
  'Privileged permissions can be made to require MFA (aal2) via security.require_mfa_for_privileged_access.';

create table public.role_permissions (
  role_id        uuid not null references public.roles (id) on delete restrict,
  permission_id  uuid not null references public.permissions (id) on delete restrict,
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  primary key (role_id, permission_id)
);
create index role_permissions_permission_idx on public.role_permissions (permission_id);

-- -----------------------------------------------------------------------------
-- Organisation memberships — a person may belong to many organisations.
-- -----------------------------------------------------------------------------
create table public.organisation_memberships (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete restrict,
  organisation_id  uuid not null references public.organisations (id) on delete restrict,
  status           public.membership_status not null default 'active',
  effective_from   timestamptz not null default now(),
  effective_to     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references auth.users (id) on delete set null,
  updated_by       uuid references auth.users (id) on delete set null,
  constraint organisation_memberships_unique unique (user_id, organisation_id),
  constraint organisation_memberships_period check (effective_to is null or effective_to > effective_from)
);
create index organisation_memberships_org_idx on public.organisation_memberships (organisation_id);

-- -----------------------------------------------------------------------------
-- Membership roles — role assignments are records with history, never deleted.
-- -----------------------------------------------------------------------------
create table public.membership_roles (
  id                 uuid primary key default gen_random_uuid(),
  membership_id      uuid not null references public.organisation_memberships (id) on delete restrict,
  role_id            uuid not null references public.roles (id) on delete restrict,
  status             public.assignment_status not null default 'active',
  effective_from     timestamptz not null default now(),
  effective_to       timestamptz,
  granted_by         uuid references auth.users (id) on delete set null,
  granted_at         timestamptz not null default now(),
  revoked_by         uuid references auth.users (id) on delete set null,
  revoked_at         timestamptz,
  revocation_reason  text check (revocation_reason is null or char_length(revocation_reason) <= 1000),
  constraint membership_roles_period check (effective_to is null or effective_to > effective_from),
  constraint membership_roles_revocation check (
    (status = 'active' and revoked_at is null) or (status = 'revoked' and revoked_at is not null)
  )
);
create unique index membership_roles_one_active_idx
  on public.membership_roles (membership_id, role_id) where status = 'active';
create index membership_roles_role_idx on public.membership_roles (role_id);

-- -----------------------------------------------------------------------------
-- Central system configuration (Handover 02 §10.83 / §10.84 — configuration
-- over hardcoding). Phase 01 holds registration and security switches only.
-- -----------------------------------------------------------------------------
create table public.system_settings (
  key          text primary key check (key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$'),
  value        jsonb not null,
  description  text not null,
  is_sensitive boolean not null default false,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);

-- -----------------------------------------------------------------------------
-- Metadata triggers
-- -----------------------------------------------------------------------------
create trigger organisations_metadata before insert or update on public.organisations
  for each row execute function private.set_record_metadata();
create trigger profiles_metadata before insert or update on public.profiles
  for each row execute function private.set_record_metadata();
create trigger roles_metadata before insert or update on public.roles
  for each row execute function private.set_record_metadata();
create trigger role_permissions_metadata before insert on public.role_permissions
  for each row execute function private.set_record_metadata();
create trigger organisation_memberships_metadata before insert or update on public.organisation_memberships
  for each row execute function private.set_record_metadata();
create trigger system_settings_metadata before insert or update on public.system_settings
  for each row execute function private.set_record_metadata();

-- -----------------------------------------------------------------------------
-- Settings accessor for trusted code
-- -----------------------------------------------------------------------------
create or replace function private.get_setting(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select value from public.system_settings where key = p_key;
$$;
revoke execute on function private.get_setting(text) from public, anon, authenticated;
grant execute on function private.get_setting(text) to service_role;
