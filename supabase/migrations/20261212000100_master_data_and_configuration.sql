-- =============================================================================
-- STDP Migration 0007 — Governed master data and administrable configuration
-- Phase 02 · Module 16 (Governance) · Decisions 10.83–10.88
--
--   10.83/10.84  Central configuration administered through the application:
--                typed settings, validation, mandatory change reason, history.
--   10.85        Common master-data framework (one governed catalogue of types).
--   10.86        Identified stewards (owner, administrator, reviewer, approver).
--   10.87        Lifecycle: proposed → under_review → approved → active →
--                inactive / deprecated → archived, plus merged.
--   10.88        Duplicate detection, aliases, controlled merge, historical
--                identifier mapping, protection of references (no hard deletes).
--
-- Decision 10.89 has no approved wording available and is NOT implemented.
-- Every rule not stated in an approved decision is recorded as a technical
-- decision in docs/decisions/MASTER_DECISION_REGISTER.md (TD-018 … TD-024).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Audit: a reason can accompany a governed change.
--    RPCs set the transaction-local setting stdp.change_reason; the audit
--    trigger records it. (audit_events remains append-only.)
-- -----------------------------------------------------------------------------
alter table public.audit_events add column change_reason text;

create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_org uuid;
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into v_changed
    from jsonb_object_keys(v_new) k
    where v_new -> k is distinct from v_old -> k
      and k not in ('updated_at', 'updated_by');
    if v_changed is null then
      return null; -- nothing material changed
    end if;
  end if;

  v_org := case
    when tg_table_name = 'organisations' then (v_row ->> 'id')::uuid
    when tg_table_name = 'membership_roles' then (
      select m.organisation_id from public.organisation_memberships m
      where m.id = (v_row ->> 'membership_id')::uuid)
    when v_row ? 'organisation_id' then (v_row ->> 'organisation_id')::uuid
    else null
  end;

  insert into public.audit_events
    (actor_id, actor_role, organisation_id, action, table_name, record_id, changed_fields,
     old_data, new_data, change_reason)
  values
    (auth.uid(), coalesce(auth.role(), session_user::text), v_org, tg_op, tg_table_name,
     coalesce(v_row ->> 'id', v_row ->> 'key', concat_ws(':', v_row ->> 'role_id', v_row ->> 'permission_id')),
     v_changed, v_old, v_new,
     nullif(btrim(coalesce(current_setting('stdp.change_reason', true), '')), ''));
  return null;
end;
$$;
revoke execute on function private.audit_row_change() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. New permissions (catalogue is changed by migration only — TD-010)
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('masterdata.read',    'M16', 'Read master data',     'Read master-data records in every lifecycle state, stewards and history.', false),
  ('masterdata.propose', 'M16', 'Propose master data',  'Propose new master-data records and submit them for review.', false),
  ('masterdata.manage',  'M16', 'Manage master data',   'Edit, activate, deactivate, deprecate and archive master data; manage aliases and stewards.', true),
  ('masterdata.approve', 'M16', 'Approve master data',  'Review, approve, return or reject proposed master data.', true),
  ('masterdata.merge',   'M16', 'Merge master data',    'Merge duplicate master-data records.', true);

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.code in ('super_admin', 'group_admin')
  and p.code in ('masterdata.read', 'masterdata.propose', 'masterdata.manage', 'masterdata.approve', 'masterdata.merge');

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('organisation_admin',   'masterdata.read'),
  ('organisation_admin',   'masterdata.propose'),
  ('programme_admin',      'masterdata.read'),
  ('programme_admin',      'masterdata.propose'),
  ('learning_admin',       'masterdata.read'),
  ('learning_admin',       'masterdata.propose'),
  ('verification_officer', 'masterdata.read'),
  ('auditor',              'masterdata.read')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code
join public.permissions p on p.code = m.permission_code;

-- -----------------------------------------------------------------------------
-- 3. Configuration (10.83 / 10.84): typed, validated, categorised settings
-- -----------------------------------------------------------------------------
alter table public.system_settings
  add column category      text not null default 'general',
  add column value_type    text not null default 'json'
    check (value_type in ('boolean', 'string', 'integer', 'json')),
  add column allowed_values jsonb
    check (allowed_values is null or jsonb_typeof(allowed_values) = 'array');

update public.system_settings set category = 'registration', value_type = 'boolean'
  where key = 'registration.enabled';
update public.system_settings set category = 'registration', value_type = 'string'
  where key in ('registration.default_organisation_code', 'registration.default_role_code');
update public.system_settings set category = 'security', value_type = 'boolean'
  where key = 'security.require_mfa_for_privileged_access';

insert into public.system_settings (key, value, description, category, value_type) values
  ('masterdata.require_separate_approver', 'true'::jsonb,
   'When true, the person who proposed a master-data record cannot also approve it (maker–checker).',
   'master_data', 'boolean');

create or replace function private.validate_setting_value()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.value is null or new.value = 'null'::jsonb then
    raise exception 'Setting % cannot be empty', new.key using errcode = '22023';
  end if;
  if new.value_type = 'boolean' and jsonb_typeof(new.value) <> 'boolean' then
    raise exception 'Setting % must be true or false', new.key using errcode = '22023';
  elsif new.value_type = 'string' and jsonb_typeof(new.value) <> 'string' then
    raise exception 'Setting % must be text', new.key using errcode = '22023';
  elsif new.value_type = 'integer' and not (
      jsonb_typeof(new.value) = 'number' and (new.value #>> '{}')::numeric = trunc((new.value #>> '{}')::numeric)
  ) then
    raise exception 'Setting % must be a whole number', new.key using errcode = '22023';
  end if;
  if new.allowed_values is not null and not (new.allowed_values @> jsonb_build_array(new.value)) then
    raise exception 'Value is not one of the allowed values for %', new.key using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger system_settings_validate before insert or update of value, value_type, allowed_values
  on public.system_settings
  for each row execute function private.validate_setting_value();

-- Settings are changed through the RPC so that a reason is always recorded.
revoke update (value) on public.system_settings from authenticated;

create or replace function public.admin_set_setting(p_key text, p_value jsonb, p_reason text)
returns public.system_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.system_settings;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not private.has_platform_permission('admin.settings.manage') then
    raise exception 'Not authorised to change system configuration' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;

  perform set_config('stdp.change_reason', btrim(p_reason), true);
  update public.system_settings set value = p_value where key = p_key
  returning * into v_row;
  if v_row.key is null then
    raise exception 'Setting not found' using errcode = 'P0002';
  end if;
  perform set_config('stdp.change_reason', '', true);
  return v_row;
end;
$$;
revoke execute on function public.admin_set_setting(text, jsonb, text) from public, anon;
grant execute on function public.admin_set_setting(text, jsonb, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Master data (10.85–10.88)
-- -----------------------------------------------------------------------------
create type public.master_data_status as enum (
  'proposed', 'under_review', 'approved', 'active', 'inactive', 'deprecated', 'merged', 'archived'
);

create type public.master_data_steward_role as enum ('owner', 'administrator', 'reviewer', 'approver');

create or replace function private.normalise_name(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(p_value), '\s+', ' ', 'g'));
$$;

-- 4.1 Catalogue of master-data types (changed by migration only)
create table public.master_data_types (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique check (code ~ '^[a-z][a-z0-9_]*$'),
  name              text not null,
  description       text not null,
  identifier_prefix text not null unique check (identifier_prefix ~ '^[A-Z]{2,6}$'),
  module_code       text not null,
  is_hierarchical   boolean not null default false,
  sort_order        integer not null default 100,
  created_at        timestamptz not null default now()
);
comment on table public.master_data_types is
  'Decision 10.85 — catalogue of governed master-data types. Changed by migration only.';

-- Types named in decision 10.85. Further approved masters are added by migration.
insert into public.master_data_types (code, name, description, identifier_prefix, module_code, is_hierarchical, sort_order) values
  ('skill',                  'Skills',                  'Skills and competencies.',                         'SKL', 'M04', true,  10),
  ('industry',               'Industries',              'Industry classifications.',                        'IND', 'M04', true,  20),
  ('job_role',               'Job roles',               'Job roles and occupations.',                       'JOB', 'M04', false, 30),
  ('qualification',          'Qualifications',          'Qualifications and credentials.',                  'QUA', 'M16', false, 40),
  ('institution',            'Institutions',            'Educational and training institutions.',           'INS', 'M16', false, 50),
  ('employer',               'Employers',               'Employer organisations.',                          'EMP', 'M16', false, 60),
  ('geography',              'Geography',               'Countries, states, regions and cities.',           'GEO', 'M16', true,  70),
  ('document_type',          'Document types',          'Types of documents accepted by the programme.',    'DOC', 'M16', false, 80),
  ('verification_authority', 'Verification authorities','Bodies that can verify documents and claims.',     'VAU', 'M16', false, 90);

-- 4.2 Permanent identifier counters (no API access)
create table public.master_data_counters (
  type_id    uuid primary key references public.master_data_types (id) on delete restrict,
  last_value bigint not null default 0
);

create or replace function private.next_master_identifier(p_type_id uuid)
returns bigint
language sql
security definer
set search_path = ''
as $$
  insert into public.master_data_counters (type_id, last_value) values (p_type_id, 1)
  on conflict (type_id) do update set last_value = public.master_data_counters.last_value + 1
  returning last_value;
$$;
revoke execute on function private.next_master_identifier(uuid) from public, anon, authenticated;

-- 4.3 Records
create table public.master_data_records (
  id              uuid primary key default gen_random_uuid(),
  type_id         uuid not null references public.master_data_types (id) on delete restrict,
  identifier      text not null unique,
  name            text not null check (char_length(btrim(name)) between 2 and 200),
  name_key        text not null,
  description     text check (description is null or char_length(description) <= 2000),
  parent_id       uuid references public.master_data_records (id) on delete restrict,
  status          public.master_data_status not null default 'proposed',
  status_reason   text,
  merged_into_id  uuid references public.master_data_records (id) on delete restrict,
  approved_by     uuid references auth.users (id) on delete set null,
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_at      timestamptz not null default now(),
  updated_by      uuid references auth.users (id) on delete set null,
  constraint master_data_merge_consistent check ((status = 'merged') = (merged_into_id is not null)),
  constraint master_data_not_self_merged check (merged_into_id is distinct from id),
  constraint master_data_not_own_parent check (parent_id is distinct from id)
);
comment on table public.master_data_records is
  'Decisions 10.85–10.88 — governed master-data records. Never hard-deleted; identifiers are permanent.';

-- Duplicate protection: one live record per normalised name (per parent for hierarchies).
create unique index master_data_records_live_name_uk on public.master_data_records
  (type_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), name_key)
  where status not in ('merged', 'archived');
create index master_data_records_type_status_idx on public.master_data_records (type_id, status);
create index master_data_records_parent_idx on public.master_data_records (parent_id);
create index master_data_records_merged_into_idx on public.master_data_records (merged_into_id);
create index master_data_records_created_by_idx on public.master_data_records (created_by);
create index master_data_records_updated_by_idx on public.master_data_records (updated_by);
create index master_data_records_approved_by_idx on public.master_data_records (approved_by);

-- 4.4 Aliases (10.88)
create table public.master_data_aliases (
  id          uuid primary key default gen_random_uuid(),
  record_id   uuid not null references public.master_data_records (id) on delete restrict,
  type_id     uuid not null references public.master_data_types (id) on delete restrict,
  alias       text not null check (char_length(btrim(alias)) between 2 and 200),
  alias_key   text not null,
  status      public.record_status not null default 'active',
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null
);
-- An alias is never deleted; retiring it sets status = 'inactive'.
create unique index master_data_aliases_active_uk on public.master_data_aliases (type_id, alias_key)
  where status = 'active';
create index master_data_aliases_updated_by_idx on public.master_data_aliases (updated_by);
create index master_data_aliases_record_idx on public.master_data_aliases (record_id);
create index master_data_aliases_created_by_idx on public.master_data_aliases (created_by);

-- 4.5 Stewards (10.86)
create table public.master_data_stewards (
  id           uuid primary key default gen_random_uuid(),
  type_id      uuid not null references public.master_data_types (id) on delete restrict,
  user_id      uuid not null references public.profiles (id) on delete restrict,
  steward_role public.master_data_steward_role not null,
  status       public.record_status not null default 'active',
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null,
  unique (type_id, user_id, steward_role)
);
create index master_data_stewards_user_idx on public.master_data_stewards (user_id);
create index master_data_stewards_created_by_idx on public.master_data_stewards (created_by);
create index master_data_stewards_updated_by_idx on public.master_data_stewards (updated_by);

-- 4.6 Lifecycle rules (10.87) — configuration, changed by migration only
create table public.master_data_transition_rules (
  from_status              public.master_data_status not null,
  to_status                public.master_data_status not null,
  required_permission      text not null references public.permissions (code) on delete restrict,
  platform_only            boolean not null default true,
  requires_reason          boolean not null default false,
  requires_different_actor boolean not null default false,
  description              text not null,
  primary key (from_status, to_status)
);

insert into public.master_data_transition_rules
  (from_status, to_status, required_permission, platform_only, requires_reason, requires_different_actor, description) values
  ('proposed',     'under_review', 'masterdata.propose', false, false, false, 'Submit a proposal for review.'),
  ('proposed',     'archived',     'masterdata.manage',  true,  true,  false, 'Withdraw a proposal.'),
  ('under_review', 'proposed',     'masterdata.approve', true,  true,  false, 'Return a proposal for changes.'),
  ('under_review', 'approved',     'masterdata.approve', true,  false, true,  'Approve a proposal (separate approver when configured).'),
  ('under_review', 'archived',     'masterdata.approve', true,  true,  false, 'Reject a proposal.'),
  ('approved',     'active',       'masterdata.manage',  true,  false, false, 'Release an approved record for use.'),
  ('active',       'inactive',     'masterdata.manage',  true,  true,  false, 'Temporarily withdraw from use.'),
  ('inactive',     'active',       'masterdata.manage',  true,  true,  false, 'Return to use.'),
  ('active',       'deprecated',   'masterdata.manage',  true,  true,  false, 'Discourage new use; keep for history.'),
  ('inactive',     'deprecated',   'masterdata.manage',  true,  true,  false, 'Discourage new use; keep for history.'),
  ('deprecated',   'archived',     'masterdata.manage',  true,  true,  false, 'Retire permanently; history preserved.'),
  ('inactive',     'archived',     'masterdata.manage',  true,  true,  false, 'Retire permanently; history preserved.');

-- 4.7 Status history (append-only)
create table public.master_data_status_history (
  id             bigint generated always as identity primary key,
  record_id      uuid not null references public.master_data_records (id) on delete restrict,
  from_status    public.master_data_status,
  to_status      public.master_data_status not null,
  reason         text,
  merged_into_id uuid references public.master_data_records (id) on delete restrict,
  actor_id       uuid,
  occurred_at    timestamptz not null default now()
);
create index master_data_status_history_record_idx on public.master_data_status_history (record_id, occurred_at);
create index master_data_status_history_merged_into_idx on public.master_data_status_history (merged_into_id);

create or replace function private.master_data_history_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'master_data_status_history is append-only' using errcode = '42501';
end;
$$;
create trigger master_data_status_history_no_change before update or delete
  on public.master_data_status_history
  for each row execute function private.master_data_history_immutable();

-- -----------------------------------------------------------------------------
-- 5. Enforcement triggers (apply to every write path)
-- -----------------------------------------------------------------------------
create or replace function private.enforce_master_data_record_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type   public.master_data_types;
  v_parent public.master_data_records;
begin
  select * into v_type from public.master_data_types where id = new.type_id;
  if not found then
    raise exception 'Unknown master-data type' using errcode = '23503';
  end if;

  if tg_op = 'INSERT' then
    new.identifier := v_type.identifier_prefix || '-' || lpad(private.next_master_identifier(new.type_id)::text, 6, '0');
    new.status := 'proposed';
    new.status_reason := null;
    new.merged_into_id := null;
    new.approved_by := null;
    new.approved_at := null;
  else
    if new.type_id <> old.type_id or new.identifier <> old.identifier then
      raise exception 'Type and permanent identifier cannot change' using errcode = '42501';
    end if;
    if old.status in ('merged', 'archived') then
      raise exception 'Merged and archived records are read-only' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if new.status = 'merged' then
        if old.status not in ('active', 'inactive', 'deprecated') or new.merged_into_id is null then
          raise exception 'Only active, inactive or deprecated records can be merged' using errcode = '23514';
        end if;
      elsif not exists (
        select 1 from public.master_data_transition_rules t
        where t.from_status = old.status and t.to_status = new.status
      ) then
        raise exception 'Transition from % to % is not permitted', old.status, new.status using errcode = '23514';
      end if;
    elsif new.merged_into_id is distinct from old.merged_into_id then
      raise exception 'Merge target can only be set by merging' using errcode = '42501';
    end if;
  end if;

  new.name := regexp_replace(btrim(new.name), '\s+', ' ', 'g');
  new.name_key := private.normalise_name(new.name);

  if new.parent_id is not null then
    if not v_type.is_hierarchical then
      raise exception '% records cannot have a parent', v_type.name using errcode = '23514';
    end if;
    select * into v_parent from public.master_data_records where id = new.parent_id;
    if not found or v_parent.type_id <> new.type_id then
      raise exception 'Parent must be a record of the same type' using errcode = '23514';
    end if;
    if exists (
      with recursive up(id, parent_id) as (
        select id, parent_id from public.master_data_records where id = new.parent_id
        union all
        select r.id, r.parent_id from public.master_data_records r join up on r.id = up.parent_id
      ) select 1 from up where id = new.id
    ) then
      raise exception 'A record cannot be placed under its own descendant' using errcode = '23514';
    end if;
  end if;

  -- A live record name may not collide with an alias of another record (flat types).
  if not v_type.is_hierarchical and new.status not in ('merged', 'archived') and exists (
    select 1 from public.master_data_aliases a
    where a.type_id = new.type_id and a.alias_key = new.name_key and a.status = 'active'
      and a.record_id <> new.id
  ) then
    raise exception 'Name is already an alias of another record' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke execute on function private.enforce_master_data_record_rules() from public, anon, authenticated;

create trigger master_data_records_enforce before insert or update on public.master_data_records
  for each row execute function private.enforce_master_data_record_rules();
create trigger master_data_records_metadata before insert or update on public.master_data_records
  for each row execute function private.set_record_metadata();
create trigger master_data_records_audit after insert or update or delete on public.master_data_records
  for each row execute function private.audit_row_change();

create or replace function private.master_data_record_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.master_data_status_history (record_id, from_status, to_status, actor_id)
  values (new.id, null, new.status, auth.uid());
  return null;
end;
$$;
revoke execute on function private.master_data_record_created() from public, anon, authenticated;
create trigger master_data_records_history after insert on public.master_data_records
  for each row execute function private.master_data_record_created();

create or replace function private.enforce_master_data_alias_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record public.master_data_records;
  v_flat   boolean;
begin
  select * into v_record from public.master_data_records where id = new.record_id;
  if not found then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;
  if v_record.status in ('merged', 'archived') then
    raise exception 'Aliases cannot be changed on merged or archived records' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.record_id <> old.record_id or new.alias <> old.alias) then
    raise exception 'An alias can only be retired or reactivated' using errcode = '42501';
  end if;
  new.type_id := v_record.type_id;
  new.alias := btrim(new.alias);
  new.alias_key := private.normalise_name(new.alias);

  select not t.is_hierarchical into v_flat from public.master_data_types t where t.id = new.type_id;
  if v_flat and new.status = 'active' and exists (
    select 1 from public.master_data_records r
    where r.type_id = new.type_id and r.name_key = new.alias_key
      and r.status not in ('merged', 'archived') and r.id <> new.record_id
  ) then
    raise exception 'Alias matches the name of another record' using errcode = '23505';
  end if;
  return new;
end;
$$;
revoke execute on function private.enforce_master_data_alias_rules() from public, anon, authenticated;
create trigger master_data_aliases_enforce before insert or update on public.master_data_aliases
  for each row execute function private.enforce_master_data_alias_rules();
create trigger master_data_aliases_metadata before insert or update on public.master_data_aliases
  for each row execute function private.set_record_metadata();
create trigger master_data_aliases_audit after insert or update or delete on public.master_data_aliases
  for each row execute function private.audit_row_change();

create or replace function private.enforce_master_data_steward_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.type_id <> old.type_id or new.user_id <> old.user_id
                           or new.steward_role <> old.steward_role) then
    raise exception 'Steward assignment can only be ended, not re-pointed' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and not exists (
    select 1 from public.profiles p where p.id = new.user_id and p.account_status = 'active'
  ) then
    raise exception 'Stewards must hold an active account' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.enforce_master_data_steward_rules() from public, anon, authenticated;
create trigger master_data_stewards_enforce before insert or update on public.master_data_stewards
  for each row execute function private.enforce_master_data_steward_rules();
create trigger master_data_stewards_metadata before insert or update on public.master_data_stewards
  for each row execute function private.set_record_metadata();
create trigger master_data_stewards_audit after insert or update or delete on public.master_data_stewards
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- 6. Privileges and Row Level Security
-- -----------------------------------------------------------------------------
revoke all on public.master_data_types, public.master_data_counters, public.master_data_records,
  public.master_data_aliases, public.master_data_stewards, public.master_data_transition_rules,
  public.master_data_status_history
from anon, authenticated;

grant select on public.master_data_types, public.master_data_records, public.master_data_aliases,
  public.master_data_stewards, public.master_data_transition_rules, public.master_data_status_history
to authenticated;

-- Status, identifier and merge target are never client-writable.
grant insert (type_id, name, description, parent_id) on public.master_data_records to authenticated;
grant update (name, description, parent_id) on public.master_data_records to authenticated;
grant insert (record_id, alias) on public.master_data_aliases to authenticated;
grant update (status) on public.master_data_aliases to authenticated;
grant insert (type_id, user_id, steward_role) on public.master_data_stewards to authenticated;
grant update (status) on public.master_data_stewards to authenticated;

alter table public.master_data_types            enable row level security;
alter table public.master_data_counters         enable row level security; -- no policies: no API access
alter table public.master_data_records          enable row level security;
alter table public.master_data_aliases          enable row level security;
alter table public.master_data_stewards         enable row level security;
alter table public.master_data_transition_rules enable row level security;
alter table public.master_data_status_history   enable row level security;

create policy master_data_types_select on public.master_data_types
  for select to authenticated using (true);
create policy master_data_rules_select on public.master_data_transition_rules
  for select to authenticated using (true);

-- Released records are readable by every signed-in person (forms need them);
-- work-in-progress records only by readers and their proposer.
-- (has_permission(code, NULL) = "anywhere": master data is platform-wide.)
create policy master_data_records_select on public.master_data_records
  for select to authenticated
  using (
    status in ('active', 'inactive', 'deprecated', 'merged')
    or (status = 'archived' and approved_at is not null)
    or created_by = auth.uid()
    or private.has_permission('masterdata.read', null)
  );

create policy master_data_records_insert on public.master_data_records
  for insert to authenticated
  with check (private.has_permission('masterdata.propose', null));

create policy master_data_records_update on public.master_data_records
  for update to authenticated
  using (
    status not in ('merged', 'archived')
    and (
      private.has_platform_permission('masterdata.manage')
      or (status = 'proposed' and created_by = auth.uid() and private.has_permission('masterdata.propose', null))
    )
  )
  with check (
    private.has_platform_permission('masterdata.manage')
    or (status = 'proposed' and created_by = auth.uid() and private.has_permission('masterdata.propose', null))
  );

create policy master_data_aliases_select on public.master_data_aliases
  for select to authenticated
  using (exists (select 1 from public.master_data_records r where r.id = record_id));
create policy master_data_aliases_insert on public.master_data_aliases
  for insert to authenticated
  with check (private.has_platform_permission('masterdata.manage'));
create policy master_data_aliases_update on public.master_data_aliases
  for update to authenticated
  using (private.has_platform_permission('masterdata.manage'))
  with check (private.has_platform_permission('masterdata.manage'));

create policy master_data_stewards_select on public.master_data_stewards
  for select to authenticated
  using (private.has_permission('masterdata.read', null));
create policy master_data_stewards_insert on public.master_data_stewards
  for insert to authenticated
  with check (private.has_platform_permission('masterdata.manage'));
create policy master_data_stewards_update on public.master_data_stewards
  for update to authenticated
  using (private.has_platform_permission('masterdata.manage'))
  with check (private.has_platform_permission('masterdata.manage'));

create policy master_data_history_select on public.master_data_status_history
  for select to authenticated
  using (exists (select 1 from public.master_data_records r where r.id = record_id));

-- -----------------------------------------------------------------------------
-- 7. Lifecycle, merge, duplicate detection and identifier resolution
-- -----------------------------------------------------------------------------
create or replace function public.master_data_transition(
  p_record_id uuid,
  p_to public.master_data_status,
  p_reason text
)
returns public.master_data_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid           uuid := auth.uid();
  v_rec           public.master_data_records;
  v_rule          public.master_data_transition_rules;
  v_allowed       boolean;
  v_parent_status public.master_data_status;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_rec from public.master_data_records where id = p_record_id for update;
  if not found then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;

  select * into v_rule from public.master_data_transition_rules
  where from_status = v_rec.status and to_status = p_to;
  if not found then
    raise exception 'Transition from % to % is not permitted', v_rec.status, p_to using errcode = '23514';
  end if;

  v_allowed := case when v_rule.platform_only
                    then private.has_platform_permission(v_rule.required_permission)
                    else private.has_permission(v_rule.required_permission, null) end;
  -- Organisation-level proposers can act only on their own proposals.
  if v_allowed and not v_rule.platform_only and v_rec.created_by is distinct from v_uid
     and not private.has_platform_permission('masterdata.manage') then
    v_allowed := false;
  end if;
  if not v_allowed then
    raise exception 'Not authorised for this change' using errcode = '42501';
  end if;

  if v_rule.requires_reason and (p_reason is null or char_length(btrim(p_reason)) < 5) then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;

  if v_rule.requires_different_actor
     and coalesce(private.get_setting('masterdata.require_separate_approver') = 'true'::jsonb, true)
     and v_rec.created_by = v_uid then
    raise exception 'The approver must be a different person from the proposer' using errcode = '42501';
  end if;

  if p_to = 'active' and v_rec.parent_id is not null then
    select status into v_parent_status from public.master_data_records where id = v_rec.parent_id;
    if v_parent_status is distinct from 'active' then
      raise exception 'The parent record must be active first' using errcode = '23514';
    end if;
  end if;

  perform set_config('stdp.change_reason', coalesce(btrim(p_reason), ''), true);
  update public.master_data_records
     set status = p_to,
         status_reason = nullif(btrim(coalesce(p_reason, '')), ''),
         approved_by = case when p_to = 'approved' then v_uid else approved_by end,
         approved_at = case when p_to = 'approved' then now() else approved_at end
   where id = p_record_id
  returning * into v_rec;
  perform set_config('stdp.change_reason', '', true);

  insert into public.master_data_status_history (record_id, from_status, to_status, reason, actor_id)
  values (v_rec.id, v_rule.from_status, p_to, nullif(btrim(coalesce(p_reason, '')), ''), v_uid);
  return v_rec;
end;
$$;
revoke execute on function public.master_data_transition(uuid, public.master_data_status, text) from public, anon;
grant execute on function public.master_data_transition(uuid, public.master_data_status, text) to authenticated;

create or replace function public.master_data_merge(p_source_id uuid, p_target_id uuid, p_reason text)
returns public.master_data_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_source public.master_data_records;
  v_target public.master_data_records;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not private.has_platform_permission('masterdata.merge') then
    raise exception 'Not authorised to merge master data' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if p_source_id = p_target_id then
    raise exception 'A record cannot be merged into itself' using errcode = '23514';
  end if;

  -- Lock in a stable order to avoid deadlocks between concurrent merges.
  perform 1 from public.master_data_records
   where id in (p_source_id, p_target_id) order by id for update;
  select * into v_source from public.master_data_records where id = p_source_id;
  select * into v_target from public.master_data_records where id = p_target_id;
  if v_source.id is null or v_target.id is null then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;
  if v_source.type_id <> v_target.type_id then
    raise exception 'Records must be of the same type' using errcode = '23514';
  end if;
  if v_source.status not in ('active', 'inactive', 'deprecated') then
    raise exception 'Only active, inactive or deprecated records can be merged away' using errcode = '23514';
  end if;
  if v_target.status <> 'active' then
    raise exception 'The surviving record must be active' using errcode = '23514';
  end if;
  if exists (
    with recursive up(id, parent_id) as (
      select id, parent_id from public.master_data_records where id = v_target.id
      union all
      select r.id, r.parent_id from public.master_data_records r join up on r.id = up.parent_id
    ) select 1 from up where id = v_source.id
  ) then
    raise exception 'A record cannot be merged into its own descendant' using errcode = '23514';
  end if;

  perform set_config('stdp.change_reason', btrim(p_reason), true);

  update public.master_data_records
     set status = 'merged', merged_into_id = v_target.id, status_reason = btrim(p_reason)
   where id = v_source.id;

  -- Children and aliases follow the surviving record; the old name becomes an alias.
  update public.master_data_records set parent_id = v_target.id where parent_id = v_source.id;
  update public.master_data_aliases set record_id = v_target.id where record_id = v_source.id;
  if private.normalise_name(v_source.name) <> v_target.name_key then
    insert into public.master_data_aliases (record_id, alias)
    values (v_target.id, v_source.name)
    on conflict (type_id, alias_key) where status = 'active' do nothing;
  end if;

  perform set_config('stdp.change_reason', '', true);

  insert into public.master_data_status_history
    (record_id, from_status, to_status, reason, merged_into_id, actor_id)
  values (v_source.id, v_source.status, 'merged', btrim(p_reason), v_target.id, v_uid);

  select * into v_target from public.master_data_records where id = v_target.id;
  return v_target;
end;
$$;
revoke execute on function public.master_data_merge(uuid, uuid, text) from public, anon;
grant execute on function public.master_data_merge(uuid, uuid, text) to authenticated;

-- Duplicate detection (invoker rights: callers see only what RLS lets them see).
create or replace function public.find_master_data_duplicates(p_type_code text, p_name text)
returns table (record_id uuid, identifier text, name text, status public.master_data_status, match_kind text)
language sql
stable
set search_path = ''
as $$
  select r.id, r.identifier, r.name, r.status, 'name'::text
  from public.master_data_records r
  join public.master_data_types t on t.id = r.type_id
  where t.code = p_type_code
    and r.name_key = private.normalise_name(p_name)
    and r.status not in ('merged', 'archived')
  union all
  select r.id, r.identifier, r.name, r.status, 'alias'::text
  from public.master_data_aliases a
  join public.master_data_records r on r.id = a.record_id
  join public.master_data_types t on t.id = a.type_id
  where t.code = p_type_code
    and a.alias_key = private.normalise_name(p_name)
    and a.status = 'active'
    and r.status not in ('merged', 'archived');
$$;
revoke execute on function public.find_master_data_duplicates(text, text) from public, anon;
grant execute on function public.find_master_data_duplicates(text, text) to authenticated;

-- Historical identifier mapping: follow merges to the surviving record.
create or replace function public.resolve_master_data_record(p_identifier text)
returns setof public.master_data_records
language sql
stable
set search_path = ''
as $$
  with recursive chain as (
    select r.*, 0 as depth from public.master_data_records r where r.identifier = p_identifier
    union all
    select n.*, c.depth + 1
    from chain c join public.master_data_records n on n.id = c.merged_into_id
    where c.depth < 20
  )
  select id, type_id, identifier, name, name_key, description, parent_id, status, status_reason,
         merged_into_id, approved_by, approved_at, created_at, created_by, updated_at, updated_by
  from chain order by depth desc limit 1;
$$;
revoke execute on function public.resolve_master_data_record(text) from public, anon;
grant execute on function public.resolve_master_data_record(text) to authenticated;
