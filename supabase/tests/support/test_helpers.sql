-- =============================================================================
-- STDP database test helpers (installed by scripts/db-test.sh before tests).
-- Works on plain PostgreSQL (with the local shim) and on a Supabase local/dev
-- database. Never install in production.
-- =============================================================================
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.user_id(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from auth.users where email = p_email;
$$;

-- Look up identifiers without RLS (tests must target rows the caller cannot see).
create or replace function tests.org_id(p_code text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.organisations where org_code = p_code;
$$;

create or replace function tests.membership_id(p_email text, p_org_code text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.organisation_memberships m
  join public.organisations o on o.id = m.organisation_id
  join auth.users u on u.id = m.user_id
  where u.email = p_email and o.org_code = p_org_code;
$$;

create or replace function tests.role_id(p_code text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.roles where code = p_code;
$$;

-- Impersonate a user exactly as PostgREST does: role + JWT claims (txn-local).
create or replace function tests.authenticate_as(p_email text, p_aal text default 'aal1')
returns void
language plpgsql
as $$
declare
  v_id uuid := tests.user_id(p_email);
begin
  if v_id is null then
    raise exception 'Unknown test user %', p_email;
  end if;
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', v_id, 'role', 'authenticated', 'aal', p_aal, 'email', p_email)::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.authenticate_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

create or replace function tests.ok(p_condition boolean, p_description text)
returns void
language plpgsql
as $$
begin
  if p_condition is not true then
    raise exception 'not ok - %', p_description;
  end if;
  raise notice 'ok - %', p_description;
end;
$$;

-- Assert that a statement raises an error (optionally a specific SQLSTATE).
create or replace function tests.throws(p_sql text, p_description text, p_errcode text default null)
returns void
language plpgsql
as $$
begin
  begin
    execute p_sql;
  exception when others then
    if p_errcode is not null and sqlstate <> p_errcode then
      raise exception 'not ok - % (expected SQLSTATE %, got %: %)', p_description, p_errcode, sqlstate, sqlerrm;
    end if;
    raise notice 'ok - %', p_description;
    return;
  end;
  raise exception 'not ok - % (statement succeeded but should have failed)', p_description;
end;
$$;

-- Assert a statement succeeds; returns affected row count.
create or replace function tests.lives(p_sql text, p_description text)
returns integer
language plpgsql
as $$
declare
  v_count integer;
begin
  begin
    execute p_sql;
    get diagnostics v_count = row_count;
  exception when others then
    raise exception 'not ok - % (%: %)', p_description, sqlstate, sqlerrm;
  end;
  raise notice 'ok - %', p_description;
  return v_count;
end;
$$;

create or replace function tests.row_count(p_sql text)
returns bigint
language plpgsql
as $$
declare
  v_count bigint;
begin
  execute format('select count(*) from (%s) s', p_sql) into v_count;
  return v_count;
end;
$$;

-- Number of rows a statement affects (0 when RLS silently filters an UPDATE).
create or replace function tests.affected(p_sql text)
returns integer
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- True when a write is refused (42501) or silently affects no rows. Supabase's
-- own storage.protect_delete trigger rejects direct deletes, while plain
-- PostgreSQL with the shim filters them to zero rows; both mean "denied".
create or replace function tests.denied_or_no_rows(p_sql text)
returns boolean
language plpgsql
as $$
declare
  v_count integer;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  return v_count = 0;
exception when insufficient_privilege then
  return true;
end;
$$;


-- Master-data lookups that bypass RLS (tests must target rows the caller cannot see).
create or replace function tests.md_id(p_name text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.master_data_records where name = p_name order by created_at desc limit 1;
$$;

create or replace function tests.md_status(p_name text)
returns public.master_data_status
language sql
stable
security definer
set search_path = ''
as $$
  select status from public.master_data_records where name = p_name order by created_at desc limit 1;
$$;

create or replace function tests.md_identifier(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select identifier from public.master_data_records where name = p_name order by created_at desc limit 1;
$$;

create or replace function tests.md_type_id(p_code text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.master_data_types where code = p_code;
$$;

grant execute on all functions in schema tests to anon, authenticated;
