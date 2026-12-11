-- =============================================================================
-- STDP Migration 0003 — Access-control functions, privileges and RLS policies
-- Phase 01 · Module 16 (Information access controls, least privilege)
--
-- Model:
--   permission granted  ⇔  active account
--                         ∧ active membership (within effective period)
--                         ∧ active role assignment (within effective period)
--                         ∧ role grants permission
--                         ∧ (role scope = platform  ∨  membership is in the target organisation)
--                         ∧ (permission not privileged ∨ MFA requirement satisfied)
-- =============================================================================

-- Safer defaults for every future object created by migrations in public:
-- anon gets nothing; functions are not executable by PUBLIC unless granted.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon;

-- -----------------------------------------------------------------------------
-- Core predicates (SECURITY DEFINER so they can read access tables without
-- recursive RLS evaluation; each one is scoped strictly to auth.uid()).
-- -----------------------------------------------------------------------------
create or replace function private.current_account_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_status = 'active'
  );
$$;

create or replace function private.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(private.get_setting('security.require_mfa_for_privileged_access') = 'true'::jsonb, false) = false
    or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- All effective (organisation, permission, scope) grants of the current user.
create or replace function private.current_permission_grants()
returns table (organisation_id uuid, permission_code text, role_scope public.role_scope)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.organisation_id, p.code, r.scope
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
    and (not p.is_privileged or private.mfa_satisfied());
$$;

-- Permission check. p_org = null means "anywhere".
create or replace function private.has_permission(p_code text, p_org uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.current_permission_grants() g
    where g.permission_code = p_code
      and (g.role_scope = 'platform' or p_org is null or g.organisation_id = p_org)
  );
$$;

create or replace function private.has_platform_permission(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.current_permission_grants() g
    where g.permission_code = p_code and g.role_scope = 'platform'
  );
$$;

create or replace function private.is_org_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_account_active() and exists (
    select 1 from public.organisation_memberships m
    where m.user_id = auth.uid()
      and m.organisation_id = p_org
      and m.status = 'active'
      and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now())
  );
$$;

create or replace function private.can_read_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user = auth.uid()
    or private.has_platform_permission('admin.users.read')
    or exists (
      select 1 from public.organisation_memberships tm
      where tm.user_id = p_user
        and private.has_permission('admin.users.read', tm.organisation_id)
    );
$$;

-- Role-assignment authority (used by RLS and by the enforcement trigger).
create or replace function private.can_assign_role(p_membership uuid, p_role uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership public.organisation_memberships%rowtype;
  v_role public.roles%rowtype;
begin
  select * into v_membership from public.organisation_memberships where id = p_membership;
  if not found or auth.uid() is null then
    return false;
  end if;

  -- Separation of duties: nobody changes their own role assignments.
  if v_membership.user_id = auth.uid() then
    return false;
  end if;

  select * into v_role from public.roles where id = p_role;
  if not found or v_role.status <> 'active' then
    return false;
  end if;

  if v_role.scope = 'platform' then
    return private.has_platform_permission('platform.roles.assign')
      and exists (select 1 from public.organisations o
                  where o.id = v_membership.organisation_id and o.is_root);
  end if;

  if v_role.is_privileged then
    return private.has_platform_permission('admin.privileged_roles.assign');
  end if;

  return private.has_permission('admin.roles.assign', v_membership.organisation_id);
end;
$$;

revoke execute on function private.current_account_active() from public, anon;
revoke execute on function private.mfa_satisfied() from public, anon;
revoke execute on function private.current_permission_grants() from public, anon;
revoke execute on function private.has_permission(text, uuid) from public, anon;
revoke execute on function private.has_platform_permission(text) from public, anon;
revoke execute on function private.is_org_member(uuid) from public, anon;
revoke execute on function private.can_read_profile(uuid) from public, anon;
revoke execute on function private.can_assign_role(uuid, uuid) from public, anon;
grant execute on function private.current_account_active() to authenticated, service_role;
grant execute on function private.mfa_satisfied() to authenticated, service_role;
grant execute on function private.current_permission_grants() to authenticated, service_role;
grant execute on function private.has_permission(text, uuid) to authenticated, service_role;
grant execute on function private.has_platform_permission(text) to authenticated, service_role;
grant execute on function private.is_org_member(uuid) to authenticated, service_role;
grant execute on function private.can_read_profile(uuid) to authenticated, service_role;
grant execute on function private.can_assign_role(uuid, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Enforcement trigger for role assignments (defence in depth beyond RLS, and
-- clear error messages for the UI).
-- -----------------------------------------------------------------------------
create or replace function private.enforce_membership_role_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_api_request() then
    -- Trusted server-side path (migrations, SECURITY DEFINER functions, service role).
    if tg_op = 'UPDATE' and old.status = 'revoked' then
      raise exception 'Revoked role assignments are immutable' using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not private.can_assign_role(new.membership_id, new.role_id) then
      raise exception 'Not authorised to assign this role (self-assignment, privileged or out-of-scope role)'
        using errcode = '42501';
    end if;
    new.status := 'active';
    new.granted_by := auth.uid();
    new.granted_at := now();
    new.revoked_by := null;
    new.revoked_at := null;
    new.revocation_reason := null;
    return new;
  end if;

  -- UPDATE: only revocation (or shortening effective_to) of an active assignment.
  if old.status = 'revoked' then
    raise exception 'Revoked role assignments are immutable' using errcode = '42501';
  end if;
  if not private.can_assign_role(old.membership_id, old.role_id) then
    raise exception 'Not authorised to change this role assignment' using errcode = '42501';
  end if;
  new.membership_id := old.membership_id;
  new.role_id := old.role_id;
  new.granted_by := old.granted_by;
  new.granted_at := old.granted_at;
  new.effective_from := old.effective_from;
  if new.status = 'revoked' then
    new.revoked_by := auth.uid();
    new.revoked_at := now();
  else
    new.revoked_by := null;
    new.revoked_at := null;
  end if;
  return new;
end;
$$;

create trigger membership_roles_enforce
  before insert or update on public.membership_roles
  for each row execute function private.enforce_membership_role_rules();

-- Membership enforcement: no self-service membership changes via the API.
create or replace function private.enforce_membership_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_api_request() then
    return new;
  end if;
  if new.user_id = auth.uid() then
    raise exception 'Users cannot create or change their own organisation membership'
      using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.organisation_id := old.organisation_id;
  end if;
  return new;
end;
$$;

create trigger organisation_memberships_enforce
  before insert or update on public.organisation_memberships
  for each row execute function private.enforce_membership_rules();

-- -----------------------------------------------------------------------------
-- Table privileges (least privilege; RLS still applies on top)
-- -----------------------------------------------------------------------------
revoke all on public.organisations, public.profiles, public.roles, public.permissions,
  public.role_permissions, public.organisation_memberships, public.membership_roles,
  public.system_settings
from anon, authenticated;

grant select on public.organisations, public.profiles, public.roles, public.permissions,
  public.role_permissions, public.organisation_memberships, public.membership_roles,
  public.system_settings
to authenticated;

-- Organisations: platform-level creation; org_code / is_root are permanent.
grant insert (org_code, name, legal_name, organisation_type, parent_organisation_id, country_code, status)
  on public.organisations to authenticated;
grant update (name, legal_name, organisation_type, parent_organisation_id, country_code, status)
  on public.organisations to authenticated;

-- Profiles: users edit only non-privileged personal fields. account_status is
-- changed exclusively through public.admin_set_account_status().
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;

-- Memberships / role assignments.
grant insert (user_id, organisation_id, status, effective_from, effective_to)
  on public.organisation_memberships to authenticated;
grant update (status, effective_to) on public.organisation_memberships to authenticated;
grant insert (membership_id, role_id, effective_from, effective_to)
  on public.membership_roles to authenticated;
grant update (status, effective_to, revocation_reason) on public.membership_roles to authenticated;

-- Settings: platform administrators only.
grant update (value) on public.system_settings to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.organisations            enable row level security;
alter table public.profiles                 enable row level security;
alter table public.roles                    enable row level security;
alter table public.permissions              enable row level security;
alter table public.role_permissions         enable row level security;
alter table public.organisation_memberships enable row level security;
alter table public.membership_roles         enable row level security;
alter table public.system_settings          enable row level security;

-- organisations
create policy organisations_select on public.organisations
  for select to authenticated
  using (private.is_org_member(id) or private.has_permission('admin.organisations.read', id));

create policy organisations_insert on public.organisations
  for insert to authenticated
  with check (private.has_platform_permission('admin.organisations.manage'));

create policy organisations_update on public.organisations
  for update to authenticated
  using (private.has_permission('admin.organisations.manage', id))
  with check (private.has_permission('admin.organisations.manage', id));

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated
  using (private.can_read_profile(id));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and private.current_account_active())
  with check (id = (select auth.uid()));

-- catalogues (read-only through the API in Phase 01; changed by migration)
create policy roles_select on public.roles
  for select to authenticated using (true);
create policy permissions_select on public.permissions
  for select to authenticated using (true);
create policy role_permissions_select on public.role_permissions
  for select to authenticated using (true);

-- organisation_memberships
create policy memberships_select on public.organisation_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_permission('admin.users.read', organisation_id));

create policy memberships_insert on public.organisation_memberships
  for insert to authenticated
  with check (
    user_id <> (select auth.uid())
    and private.has_permission('admin.memberships.manage', organisation_id)
  );

create policy memberships_update on public.organisation_memberships
  for update to authenticated
  using (
    user_id <> (select auth.uid())
    and private.has_permission('admin.memberships.manage', organisation_id)
  )
  with check (
    user_id <> (select auth.uid())
    and private.has_permission('admin.memberships.manage', organisation_id)
  );

-- membership_roles
create policy membership_roles_select on public.membership_roles
  for select to authenticated
  using (exists (
    select 1 from public.organisation_memberships m
    where m.id = membership_id
      and (m.user_id = (select auth.uid()) or private.has_permission('admin.users.read', m.organisation_id))
  ));

create policy membership_roles_insert on public.membership_roles
  for insert to authenticated
  with check (private.can_assign_role(membership_id, role_id));

create policy membership_roles_update on public.membership_roles
  for update to authenticated
  using (private.can_assign_role(membership_id, role_id))
  with check (private.can_assign_role(membership_id, role_id));

-- system_settings (no client reads of sensitive settings)
create policy system_settings_select on public.system_settings
  for select to authenticated
  using (private.has_platform_permission('admin.settings.manage'));

create policy system_settings_update on public.system_settings
  for update to authenticated
  using (private.has_platform_permission('admin.settings.manage'))
  with check (private.has_platform_permission('admin.settings.manage'));

-- -----------------------------------------------------------------------------
-- RPC: access context for the signed-in user (drives navigation/workspaces).
-- The UI uses this for convenience only; the database enforces every rule.
-- -----------------------------------------------------------------------------
create or replace function public.get_my_access_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile jsonb;
  v_platform text[];
  v_memberships jsonb;
begin
  if v_uid is null then
    return null;
  end if;

  select jsonb_build_object(
           'id', p.id, 'stdp_id', p.stdp_id, 'full_name', p.full_name, 'email', p.email,
           'phone', p.phone, 'avatar_path', p.avatar_path, 'account_status', p.account_status,
           'created_at', p.created_at)
    into v_profile
  from public.profiles p where p.id = v_uid;

  select coalesce(array_agg(distinct g.permission_code order by g.permission_code), '{}')
    into v_platform
  from private.current_permission_grants() g
  where g.role_scope = 'platform';

  select coalesce(jsonb_agg(x order by x ->> 'is_root' desc, x -> 'organisation' ->> 'name'), '[]'::jsonb)
    into v_memberships
  from (
    select jsonb_build_object(
      'membership_id', m.id,
      'status', m.status,
      'is_root', o.is_root,
      'organisation', jsonb_build_object(
        'id', o.id, 'org_code', o.org_code, 'name', o.name,
        'organisation_type', o.organisation_type, 'is_root', o.is_root),
      'roles', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'code', r.code, 'name', r.name, 'scope', r.scope,
                 'default_workspace', r.default_workspace, 'is_privileged', r.is_privileged)
               order by r.sort_order)
        from public.membership_roles mr
        join public.roles r on r.id = mr.role_id
        where mr.membership_id = m.id
          and mr.status = 'active' and r.status = 'active'
          and mr.effective_from <= now() and (mr.effective_to is null or mr.effective_to > now())
      ), '[]'::jsonb),
      'permissions', to_jsonb(coalesce((
        select array_agg(distinct g.permission_code order by g.permission_code)
        from private.current_permission_grants() g
        where g.role_scope = 'platform' or g.organisation_id = m.organisation_id
      ), '{}'::text[]))
    ) as x
    from public.organisation_memberships m
    join public.organisations o on o.id = m.organisation_id
    where m.user_id = v_uid
      and m.status = 'active' and o.status = 'active'
      and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now())
  ) s;

  return jsonb_build_object(
    'profile', v_profile,
    'account_active', private.current_account_active(),
    'platform_permissions', to_jsonb(v_platform),
    'memberships', case when private.current_account_active() then v_memberships else '[]'::jsonb end
  );
end;
$$;
revoke execute on function public.get_my_access_context() from public, anon;
grant execute on function public.get_my_access_context() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- RPC: administrator changes a person's account status (with reason).
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_account_status(
  p_user_id uuid,
  p_status public.account_status,
  p_reason text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.profiles;
  v_target_privileged boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own account status' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;

  if not (
    private.has_platform_permission('admin.users.manage')
    or exists (select 1 from public.organisation_memberships tm
               where tm.user_id = p_user_id
                 and private.has_permission('admin.users.manage', tm.organisation_id))
  ) then
    raise exception 'Not authorised to manage this account' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
    join public.roles r on r.id = mr.role_id
    where m.user_id = p_user_id and (r.scope = 'platform' or r.is_privileged)
  ) into v_target_privileged;

  if v_target_privileged and not private.has_platform_permission('platform.administer') then
    raise exception 'Only platform administrators can change the status of privileged accounts'
      using errcode = '42501';
  end if;

  update public.profiles
     set account_status = p_status, status_reason = btrim(p_reason)
   where id = p_user_id
  returning * into v_result;

  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  return v_result;
end;
$$;
revoke execute on function public.admin_set_account_status(uuid, public.account_status, text) from public, anon;
grant execute on function public.admin_set_account_status(uuid, public.account_status, text) to authenticated;
