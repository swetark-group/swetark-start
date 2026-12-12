-- =============================================================================
-- STDP Migration 0010 — Notifications, invitations and approval workflow
-- Phase 02 · Module 01 (Identity, Access and Administration) / Module 16
--
--   * In-app notifications (no e-mail: Supabase's built-in mailer sends only
--     authentication e-mails; custom e-mail needs a provider — not approved).
--   * Invitations: existing people are added directly; unknown e-mail addresses
--     get a pending invitation that is applied once that e-mail is CONFIRMED.
--   * Approval workflow: organisation administrators REQUEST a privileged role;
--     a platform administrator with admin.privileged_roles.assign decides.
-- All writes go through SECURITY DEFINER functions; clients have SELECT only.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Notifications
-- -----------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete restrict,
  kind       text not null check (kind ~ '^[a-z][a-z0-9_.]*$'),
  title      text not null check (char_length(title) between 1 and 200),
  body       text check (body is null or char_length(body) <= 1000),
  link       text check (link is null or link ~ '^/[A-Za-z0-9/_?=&.#-]*$'),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create or replace function private.notify(
  p_user uuid, p_kind text, p_title text, p_body text default null, p_link text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, link)
  select p_user, p_kind, left(p_title, 200), left(p_body, 1000), p_link
  where p_user is not null
    and exists (select 1 from public.profiles p where p.id = p_user and p.account_status = 'active');
$$;
revoke execute on function private.notify(uuid, text, text, text, text) from public, anon, authenticated;

-- Active people holding a permission through a platform-scope role.
create or replace function private.users_with_platform_permission(p_code text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.user_id
  from public.organisation_memberships m
  join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
  join public.roles r on r.id = mr.role_id and r.scope = 'platform' and r.status = 'active'
  join public.role_permissions rp on rp.role_id = r.id
  join public.permissions p on p.id = rp.permission_id and p.code = p_code
  join public.profiles pr on pr.id = m.user_id and pr.account_status = 'active'
  where m.status = 'active'
    and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now());
$$;
revoke execute on function private.users_with_platform_permission(text) from public, anon, authenticated;

create or replace function public.mark_all_notifications_read()
returns integer
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.notifications set read_at = now()
    where user_id = auth.uid() and read_at is null
    returning 1
  ) select count(*)::integer from u;
$$;
revoke execute on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- Master-data lifecycle → notifications (driven by the append-only history).
create or replace function private.notify_master_data_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec public.master_data_records;
  v_label text;
  v_user uuid;
begin
  if new.from_status is null then
    return null; -- creation is not notified
  end if;
  select * into v_rec from public.master_data_records where id = new.record_id;
  v_label := v_rec.identifier || ' — ' || v_rec.name;

  if new.to_status = 'under_review' then
    for v_user in select * from private.users_with_platform_permission('masterdata.approve') loop
      if v_user is distinct from new.actor_id then
        perform private.notify(v_user, 'masterdata.review_requested', 'Review requested: ' || v_label,
          'A master-data proposal is waiting for review.', '/admin/master-data');
      end if;
    end loop;
  elsif v_rec.created_by is not null and v_rec.created_by is distinct from new.actor_id then
    perform private.notify(v_rec.created_by, 'masterdata.status_changed',
      v_label || ' is now ' || replace(new.to_status::text, '_', ' '),
      new.reason, '/admin/master-data');
  end if;
  return null;
end;
$$;
revoke execute on function private.notify_master_data_status() from public, anon, authenticated;
create trigger master_data_status_notify after insert on public.master_data_status_history
  for each row execute function private.notify_master_data_status();

-- -----------------------------------------------------------------------------
-- 2. Invitations
-- -----------------------------------------------------------------------------
create type public.invitation_status as enum ('pending', 'accepted', 'revoked', 'expired');

create table public.organisation_invitations (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  email           text not null check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role_id         uuid not null references public.roles (id) on delete restrict,
  status          public.invitation_status not null default 'pending',
  note            text check (note is null or char_length(note) <= 500),
  invited_by      uuid references auth.users (id) on delete set null,
  expires_at      timestamptz not null default now() + interval '30 days',
  accepted_user_id uuid references public.profiles (id) on delete restrict,
  accepted_at     timestamptz,
  revoked_by      uuid references auth.users (id) on delete set null,
  revoked_at      timestamptz,
  revoke_reason   text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index organisation_invitations_pending_uk
  on public.organisation_invitations (organisation_id, email, role_id) where status = 'pending';
create index organisation_invitations_email_idx on public.organisation_invitations (email) where status = 'pending';
create index organisation_invitations_org_idx on public.organisation_invitations (organisation_id, status);
create index organisation_invitations_role_idx on public.organisation_invitations (role_id);
create index organisation_invitations_invited_by_idx on public.organisation_invitations (invited_by);
create index organisation_invitations_accepted_user_idx on public.organisation_invitations (accepted_user_id);
create index organisation_invitations_revoked_by_idx on public.organisation_invitations (revoked_by);

create trigger organisation_invitations_metadata before insert or update on public.organisation_invitations
  for each row execute function private.set_record_metadata();
create trigger organisation_invitations_audit after insert or update or delete on public.organisation_invitations
  for each row execute function private.audit_row_change();

-- Same authority rules as private.can_assign_role(), but for an organisation + role
-- (no membership exists yet). Platform-scope roles are never invited.
create or replace function private.can_invite_role(p_org uuid, p_role uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
begin
  if auth.uid() is null then
    return false;
  end if;
  select * into v_role from public.roles where id = p_role;
  if not found or v_role.status <> 'active' or v_role.scope <> 'organisation' then
    return false;
  end if;
  if not private.has_permission('admin.memberships.manage', p_org) then
    return false;
  end if;
  if v_role.is_privileged then
    return private.has_platform_permission('admin.privileged_roles.assign');
  end if;
  return private.has_permission('admin.roles.assign', p_org);
end;
$$;
revoke execute on function private.can_invite_role(uuid, uuid) from public, anon;
grant execute on function private.can_invite_role(uuid, uuid) to authenticated, service_role;

-- Ensure a membership and an active role assignment (trusted, non-API path).
create or replace function private.grant_membership_role(
  p_user uuid, p_org uuid, p_role uuid, p_granted_by uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membership uuid;
begin
  insert into public.organisation_memberships (user_id, organisation_id)
  values (p_user, p_org)
  on conflict (user_id, organisation_id) do update
    set status = 'active', effective_to = null
    where public.organisation_memberships.status <> 'active'
  returning id into v_membership;
  if v_membership is null then
    select id into v_membership from public.organisation_memberships
    where user_id = p_user and organisation_id = p_org;
  end if;

  if not exists (
    select 1 from public.membership_roles
    where membership_id = v_membership and role_id = p_role and status = 'active'
  ) then
    insert into public.membership_roles (membership_id, role_id, granted_by)
    values (v_membership, p_role, p_granted_by);
  end if;
end;
$$;
revoke execute on function private.grant_membership_role(uuid, uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.invite_person(
  p_organisation_id uuid, p_email text, p_role_id uuid, p_note text default null
)
returns public.organisation_invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_org   public.organisations%rowtype;
  v_role  public.roles%rowtype;
  v_target uuid;
  v_inv   public.organisation_invitations;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid e-mail address' using errcode = '22023';
  end if;
  select * into v_org from public.organisations where id = p_organisation_id;
  if not found or v_org.status <> 'active' then
    raise exception 'Organisation not found or not active' using errcode = 'P0002';
  end if;
  if not private.can_invite_role(p_organisation_id, p_role_id) then
    raise exception 'Not authorised to invite people into this role' using errcode = '42501';
  end if;
  select * into v_role from public.roles where id = p_role_id;

  select id into v_target from public.profiles
  where lower(email) = v_email and account_status = 'active';
  if v_target = v_uid then
    raise exception 'You cannot invite yourself' using errcode = '42501';
  end if;

  if v_target is not null then
    -- Existing person: add directly and keep the invitation as the record of why.
    perform private.grant_membership_role(v_target, p_organisation_id, p_role_id, v_uid);
    insert into public.organisation_invitations
      (organisation_id, email, role_id, status, note, invited_by, accepted_user_id, accepted_at)
    values (p_organisation_id, v_email, p_role_id, 'accepted', left(p_note, 500), v_uid, v_target, now())
    returning * into v_inv;
    perform private.notify(v_target, 'invitation.added',
      'You were added to ' || v_org.name || ' as ' || v_role.name, left(p_note, 500), '/app');
    return v_inv;
  end if;

  insert into public.organisation_invitations (organisation_id, email, role_id, note, invited_by)
  values (p_organisation_id, v_email, p_role_id, left(p_note, 500), v_uid)
  returning * into v_inv;
  return v_inv;
end;
$$;
revoke execute on function public.invite_person(uuid, text, uuid, text) from public, anon;
grant execute on function public.invite_person(uuid, text, uuid, text) to authenticated;

create or replace function public.revoke_invitation(p_invitation_id uuid, p_reason text)
returns public.organisation_invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.organisation_invitations;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  select * into v_inv from public.organisation_invitations where id = p_invitation_id for update;
  if not found then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  if not private.can_invite_role(v_inv.organisation_id, v_inv.role_id) then
    raise exception 'Not authorised to revoke this invitation' using errcode = '42501';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'Only pending invitations can be revoked' using errcode = '23514';
  end if;
  update public.organisation_invitations
     set status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), revoke_reason = btrim(p_reason)
   where id = p_invitation_id
  returning * into v_inv;
  return v_inv;
end;
$$;
revoke execute on function public.revoke_invitation(uuid, text) from public, anon;
grant execute on function public.revoke_invitation(uuid, text) to authenticated;

-- Apply pending invitations once the person's e-mail address is CONFIRMED.
create or replace function private.apply_pending_invitations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv  public.organisation_invitations;
  v_org  public.organisations%rowtype;
  v_role public.roles%rowtype;
begin
  if new.email_confirmed_at is null or new.email is null then
    return null;
  end if;
  update public.organisation_invitations set status = 'expired'
   where status = 'pending' and expires_at <= now() and email = lower(btrim(new.email));

  for v_inv in
    select * from public.organisation_invitations
    where status = 'pending' and email = lower(btrim(new.email)) and expires_at > now()
    order by created_at
  loop
    select * into v_org from public.organisations where id = v_inv.organisation_id;
    select * into v_role from public.roles where id = v_inv.role_id;
    if v_org.status = 'active' and v_role.status = 'active' and v_role.scope = 'organisation'
       and exists (select 1 from public.profiles p where p.id = new.id and p.account_status = 'active') then
      perform private.grant_membership_role(new.id, v_inv.organisation_id, v_inv.role_id, v_inv.invited_by);
      update public.organisation_invitations
         set status = 'accepted', accepted_user_id = new.id, accepted_at = now()
       where id = v_inv.id;
      perform private.notify(new.id, 'invitation.accepted',
        'You joined ' || v_org.name || ' as ' || v_role.name, v_inv.note, '/app');
    end if;
  end loop;
  return null;
end;
$$;
revoke execute on function private.apply_pending_invitations() from public, anon, authenticated;
-- Named so that it fires AFTER on_auth_user_created (alphabetical order), once the profile exists.
create trigger on_auth_user_created_invitations
  after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function private.apply_pending_invitations();

-- -----------------------------------------------------------------------------
-- 3. Approval workflow (generic engine, one request type in Phase 02)
-- -----------------------------------------------------------------------------
create type public.approval_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table public.approval_types (
  code                text primary key check (code ~ '^[a-z][a-z0-9_]*$'),
  name                text not null,
  description         text not null,
  approver_permission text not null references public.permissions (code) on delete restrict
);
insert into public.approval_types (code, name, description, approver_permission) values
  ('role_assignment', 'Privileged role assignment',
   'An organisation administrator asks for a privileged organisation role to be granted to a member.',
   'admin.privileged_roles.assign');

create table public.approval_requests (
  id              uuid primary key default gen_random_uuid(),
  type_code       text not null references public.approval_types (code) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  payload         jsonb not null,
  justification   text not null check (char_length(btrim(justification)) between 10 and 1000),
  status          public.approval_status not null default 'pending',
  requested_by    uuid not null references public.profiles (id) on delete restrict,
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_reason text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index approval_requests_pending_uk
  on public.approval_requests (type_code, (payload ->> 'membership_id'), (payload ->> 'role_id'))
  where status = 'pending';
create index approval_requests_org_idx on public.approval_requests (organisation_id, status);
create index approval_requests_requested_by_idx on public.approval_requests (requested_by);
create index approval_requests_decided_by_idx on public.approval_requests (decided_by);
create index approval_requests_type_idx on public.approval_requests (type_code);
create index approval_types_permission_idx on public.approval_types (approver_permission);

create trigger approval_requests_metadata before insert or update on public.approval_requests
  for each row execute function private.set_record_metadata();
create trigger approval_requests_audit after insert or update or delete on public.approval_requests
  for each row execute function private.audit_row_change();

create or replace function public.request_role_assignment(
  p_membership_id uuid, p_role_id uuid, p_justification text
)
returns public.approval_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_m    public.organisation_memberships%rowtype;
  v_role public.roles%rowtype;
  v_req  public.approval_requests;
  v_user uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_m from public.organisation_memberships where id = p_membership_id;
  select * into v_role from public.roles where id = p_role_id;
  if v_m.id is null or v_role.id is null then
    raise exception 'Membership or role not found' using errcode = 'P0002';
  end if;
  if v_role.scope <> 'organisation' or not v_role.is_privileged or v_role.status <> 'active' then
    raise exception 'Only privileged organisation roles need an approval request' using errcode = '23514';
  end if;
  if v_m.status <> 'active' then
    raise exception 'The person must be an active member of the organisation' using errcode = '23514';
  end if;
  if not private.has_permission('admin.roles.assign', v_m.organisation_id) then
    raise exception 'Not authorised to request roles in this organisation' using errcode = '42501';
  end if;
  if v_m.user_id = v_uid then
    raise exception 'You cannot request a role for yourself' using errcode = '42501';
  end if;
  if exists (select 1 from public.membership_roles
             where membership_id = p_membership_id and role_id = p_role_id and status = 'active') then
    raise exception 'The person already holds this role' using errcode = '23505';
  end if;

  insert into public.approval_requests (type_code, organisation_id, payload, justification, requested_by)
  values ('role_assignment', v_m.organisation_id,
          jsonb_build_object('membership_id', p_membership_id, 'role_id', p_role_id),
          btrim(p_justification), v_uid)
  returning * into v_req;

  for v_user in select * from private.users_with_platform_permission('admin.privileged_roles.assign') loop
    if v_user <> v_uid and v_user <> v_m.user_id then
      perform private.notify(v_user, 'approval.requested', 'Approval requested: ' || v_role.name,
        left(btrim(p_justification), 300), '/admin/approvals');
    end if;
  end loop;
  return v_req;
end;
$$;
revoke execute on function public.request_role_assignment(uuid, uuid, text) from public, anon;
grant execute on function public.request_role_assignment(uuid, uuid, text) to authenticated;

create or replace function public.decide_approval(p_request_id uuid, p_approve boolean, p_reason text)
returns public.approval_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_req  public.approval_requests;
  v_type public.approval_types;
  v_m    public.organisation_memberships%rowtype;
  v_role public.roles%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_req from public.approval_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  select * into v_type from public.approval_types where code = v_req.type_code;
  if not private.has_platform_permission(v_type.approver_permission) then
    raise exception 'Not authorised to decide this request' using errcode = '42501';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'This request has already been decided' using errcode = '23514';
  end if;
  if v_req.requested_by = v_uid then
    raise exception 'You cannot decide your own request' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;

  if p_approve then
    select * into v_m from public.organisation_memberships where id = (v_req.payload ->> 'membership_id')::uuid;
    select * into v_role from public.roles where id = (v_req.payload ->> 'role_id')::uuid;
    if v_m.user_id = v_uid then
      raise exception 'You cannot approve a role for yourself' using errcode = '42501';
    end if;
    if v_m.status <> 'active' or v_role.status <> 'active' then
      raise exception 'The membership or role is no longer active' using errcode = '23514';
    end if;
    perform private.grant_membership_role(v_m.user_id, v_m.organisation_id, v_role.id, v_uid);
    perform private.notify(v_m.user_id, 'role.granted', 'You were granted the role ' || v_role.name, null, '/app');
  end if;

  update public.approval_requests
     set status = case when p_approve then 'approved'::public.approval_status else 'rejected'::public.approval_status end,
         decided_by = v_uid, decided_at = now(), decision_reason = btrim(p_reason)
   where id = p_request_id
  returning * into v_req;

  perform private.notify(v_req.requested_by, 'approval.decided',
    'Your request was ' || v_req.status::text, btrim(p_reason), '/admin/approvals');
  return v_req;
end;
$$;
revoke execute on function public.decide_approval(uuid, boolean, text) from public, anon;
grant execute on function public.decide_approval(uuid, boolean, text) to authenticated;

create or replace function public.cancel_approval(p_request_id uuid)
returns public.approval_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.approval_requests;
begin
  select * into v_req from public.approval_requests where id = p_request_id for update;
  if not found or v_req.requested_by is distinct from auth.uid() then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Only pending requests can be cancelled' using errcode = '23514';
  end if;
  update public.approval_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now()
   where id = p_request_id returning * into v_req;
  return v_req;
end;
$$;
revoke execute on function public.cancel_approval(uuid) from public, anon;
grant execute on function public.cancel_approval(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Privileges and RLS
-- -----------------------------------------------------------------------------
revoke all on public.notifications, public.organisation_invitations, public.approval_types,
  public.approval_requests from anon, authenticated;
grant select on public.notifications, public.organisation_invitations, public.approval_types,
  public.approval_requests to authenticated;
grant update (read_at) on public.notifications to authenticated;

alter table public.notifications            enable row level security;
alter table public.organisation_invitations enable row level security;
alter table public.approval_types           enable row level security;
alter table public.approval_requests        enable row level security;

create policy notifications_select on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy organisation_invitations_select on public.organisation_invitations
  for select to authenticated
  using (private.has_permission('admin.memberships.manage', organisation_id));

create policy approval_types_select on public.approval_types
  for select to authenticated using (true);

create policy approval_requests_select on public.approval_requests
  for select to authenticated
  using (
    requested_by = (select auth.uid())
    or private.has_platform_permission('admin.privileged_roles.assign')
    or private.has_permission('admin.memberships.manage', organisation_id)
  );
