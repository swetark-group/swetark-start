-- Phase 82 — proposed design PD-17.1 (hidden developer panel).
-- Requested by the Project Authority on 23 Dec 2026: one developer who holds every right and feature of the app, whose
-- panel opens only at /developer and is not offered anywhere in the app. Only the e-mail the Project Authority named
-- may be the developer, and Super Administrator does not open it.
--   * public.developer_access is the allowlist: one row per developer account. Nobody can read or write it through the
--     API (RLS on, no policy, no grant). Rows are added by the Project Authority's approved SQL only; this migration adds none.
--   * private.is_developer(): the signed-in account is on the list, active, with a confirmed e-mail.
--   * private.current_permission_grants() now also gives a developer every active permission at platform level.
--     Everything that already asks has_permission / has_platform_permission (tables, functions, menus) therefore treats
--     the developer as holding every right, including permissions added later. Privileged permissions still need MFA.
--     Separation of duties stays: nobody can change their own role assignments, and nothing here allows hard deletes of
--     people, memberships, role assignments, documents or audit rows.
--   * am_i_developer(), developer_system_status() and developer_lookup_person() back the panel; the last two refuse
--     anybody who is not a developer, so a Super Administrator gets "not authorised".

create table public.developer_access (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references public.profiles (id) on delete restrict,
  is_active  boolean not null default true,
  note       text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.developer_access enable row level security;
revoke all on public.developer_access from anon, authenticated;
create trigger developer_access_audit after insert or update or delete on public.developer_access
  for each row execute function private.audit_row_change();

create or replace function private.is_developer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.developer_access d
      join public.profiles p on p.id = d.user_id
      join auth.users u on u.id = d.user_id
     where d.user_id = auth.uid()
       and d.is_active
       and p.account_status = 'active'
       and u.email_confirmed_at is not null
  );
$$;
revoke execute on function private.is_developer() from public, anon;
grant execute on function private.is_developer() to authenticated, service_role;

create or replace function private.current_permission_grants()
returns table (organisation_id uuid, permission_code text, role_scope public.role_scope)
language sql stable security definer set search_path = '' as $$
  select distinct g.org_id, g.code, g.scope
  from (
    select m.organisation_id as org_id, p.code, r.scope
    from public.organisation_memberships m
    join public.organisations o     on o.id = m.organisation_id
    join public.membership_roles mr on mr.membership_id = m.id
    join public.roles r             on r.id = mr.role_id
    join public.role_permissions rp on rp.role_id = r.id
    join public.permissions p       on p.id = rp.permission_id
    where m.user_id = auth.uid()
      and private.current_account_active()
      and m.status = 'active'
      and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now())
      and mr.status = 'active'
      and mr.effective_from <= now() and (mr.effective_to is null or mr.effective_to > now())
      and o.status = 'active'
      and r.status = 'active'
      and p.status = 'active'
      and (not p.is_privileged or private.mfa_satisfied())
    union all
    select null::uuid, p.code, 'platform'::public.role_scope
    from public.permissions p
    where p.status = 'active'
      and private.is_developer()
      and (not p.is_privileged or private.mfa_satisfied())
  ) g;
$$;

create or replace function public.am_i_developer()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_developer(), false);
$$;
revoke execute on function public.am_i_developer() from public, anon;
grant execute on function public.am_i_developer() to authenticated;

create or replace function public.developer_system_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_jobs jsonb;
  v_migrations jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not coalesce(private.is_developer(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('job', j.job_key, 'enabled', j.enabled, 'last_run_at', j.last_run_at,
                                              'last_status', j.last_status) order by j.job_key), '[]'::jsonb)
    into v_jobs from public.background_jobs j;
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    execute $q$select jsonb_build_object('applied', count(*), 'latest', max(version)) from supabase_migrations.schema_migrations$q$
      into v_migrations;
  end if;
  return jsonb_build_object(
    'people', (select count(*) from public.profiles),
    'active_people', (select count(*) from public.profiles where account_status = 'active'),
    'organisations', (select count(*) from public.organisations),
    'programmes_published', (select count(*) from public.programmes where status = 'published'),
    'programmes_other', (select count(*) from public.programmes where status <> 'published'),
    'enrolments_active', (select count(*) from public.enrolments where status = 'active'),
    'certificates_issued', (select count(*) from public.certificates where status = 'issued'),
    'audit_events', (select count(*) from public.audit_events),
    'student_downloads', (select count(*) from public.data_export_log),
    'jobs', v_jobs,
    'migrations', v_migrations
  );
end;
$$;
revoke execute on function public.developer_system_status() from public, anon;
grant execute on function public.developer_system_status() to authenticated;

-- Roles and permissions of a person, found by e-mail, START ID or name (at least three characters, ten people at most).
create or replace function public.developer_lookup_person(p_query text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  q text := btrim(coalesce(p_query, ''));
begin
  if auth.uid() is null or not coalesce(private.is_developer(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if char_length(q) < 3 then raise exception 'Type at least three characters' using errcode = '22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'start_id', p.stdp_id, 'full_name', p.full_name, 'email', p.email, 'account_status', p.account_status::text,
      'memberships', coalesce((
        select jsonb_agg(jsonb_build_object(
          'organisation', o.name, 'membership_status', m.status::text,
          'roles', coalesce((select jsonb_agg(jsonb_build_object('role', r.name, 'code', r.code, 'status', mr.status::text, 'until', mr.effective_to) order by r.sort_order)
                               from public.membership_roles mr join public.roles r on r.id = mr.role_id where mr.membership_id = m.id), '[]'::jsonb),
          'permissions', coalesce((select jsonb_agg(distinct pm.code)
                               from public.membership_roles mr
                               join public.roles r on r.id = mr.role_id and r.status = 'active'
                               join public.role_permissions rp on rp.role_id = r.id
                               join public.permissions pm on pm.id = rp.permission_id and pm.status = 'active'
                              where mr.membership_id = m.id and mr.status = 'active'
                                and (mr.effective_to is null or mr.effective_to > now())), '[]'::jsonb)
        ) order by o.name)
        from public.organisation_memberships m join public.organisations o on o.id = m.organisation_id
       where m.user_id = p.id), '[]'::jsonb)
    ))
    from (select * from public.profiles
           where email ilike '%' || q || '%' or stdp_id ilike '%' || q || '%' or full_name ilike '%' || q || '%'
           order by full_name limit 10) p
  ), '[]'::jsonb);
end;
$$;
revoke execute on function public.developer_lookup_person(text) from public, anon;
grant execute on function public.developer_lookup_person(text) to authenticated;
