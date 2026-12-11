-- =============================================================================
-- STDP Migration 0001 — Foundation: schemas, enumerations, utility functions
-- Phase 01 · Module 16 (Governance, Security and Compliance)
--
-- Conventions (see docs/database/DATABASE_ARCHITECTURE.md):
--   * public   — tables exposed through the Supabase Data API, ALWAYS with RLS.
--   * private  — internal helper functions/triggers. NOT exposed through the
--                Data API (do not add it to "Exposed schemas" in Supabase).
--   * Every function sets search_path = '' and fully qualifies objects.
-- =============================================================================

create schema if not exists private;
comment on schema private is
  'STDP internal helpers (security functions, triggers). Never expose via the Data API.';

-- API roles need USAGE to evaluate RLS policies that call private helpers.
grant usage on schema private to authenticated, service_role;
revoke all on schema private from anon, public;

-- -----------------------------------------------------------------------------
-- Enumerations (lifecycle states). New values are added by migration only.
-- -----------------------------------------------------------------------------
create type public.record_status as enum ('active', 'inactive', 'archived');

create type public.account_status as enum ('pending', 'active', 'suspended', 'deactivated');

create type public.membership_status as enum ('pending', 'active', 'suspended', 'ended');

create type public.role_scope as enum ('platform', 'organisation');

create type public.organisation_type as enum (
  'group', 'company', 'academy', 'institution', 'employer', 'partner', 'other'
);

create type public.assignment_status as enum ('active', 'revoked');

create type public.document_category as enum (
  'identity', 'education', 'professional', 'experience', 'resume', 'certification', 'other'
);

create type public.verification_status as enum (
  'submitted', 'under_review', 'verified', 'rejected'
);

create type public.document_status as enum ('active', 'superseded', 'withdrawn');

-- -----------------------------------------------------------------------------
-- Utility: true when the current database role is a Supabase API role
-- (i.e. the request came from a browser/client through PostgREST/Storage).
-- Inside SECURITY DEFINER functions current_user is the function owner, so
-- trusted server-side code paths are not treated as API calls.
-- -----------------------------------------------------------------------------
create or replace function private.is_api_request()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

-- -----------------------------------------------------------------------------
-- Utility trigger: maintain updated_at / updated_by / created_by.
-- created_by/updated_by are only set when the column exists on the table.
-- -----------------------------------------------------------------------------
create or replace function private.set_record_metadata()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_row jsonb := to_jsonb(new);
begin
  if tg_op = 'INSERT' then
    if v_row ? 'created_at' then
      new := jsonb_populate_record(new, jsonb_build_object('created_at', now()));
    end if;
    if v_row ? 'created_by' and v_actor is not null then
      new := jsonb_populate_record(new, jsonb_build_object('created_by', v_actor));
    end if;
  else
    -- created_* columns are immutable after insert
    if v_row ? 'created_at' then
      new := jsonb_populate_record(new, jsonb_build_object('created_at', to_jsonb(old) -> 'created_at'));
    end if;
    if v_row ? 'created_by' then
      new := jsonb_populate_record(new, jsonb_build_object('created_by', to_jsonb(old) -> 'created_by'));
    end if;
  end if;

  if v_row ? 'updated_at' then
    new := jsonb_populate_record(new, jsonb_build_object('updated_at', now()));
  end if;
  if v_row ? 'updated_by' and v_actor is not null then
    new := jsonb_populate_record(new, jsonb_build_object('updated_by', v_actor));
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Utility: safe text -> uuid conversion (returns null instead of raising).
-- Used by storage policies that read identifiers from object paths.
-- -----------------------------------------------------------------------------
create or replace function private.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p_value::uuid;
exception when others then
  return null;
end;
$$;

grant execute on function private.is_api_request() to authenticated, service_role;
grant execute on function private.try_uuid(text) to authenticated, service_role;
revoke execute on function private.set_record_metadata() from public;
