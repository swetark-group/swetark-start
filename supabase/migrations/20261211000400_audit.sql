-- =============================================================================
-- STDP Migration 0004 — Append-only audit trail
-- Phase 01 · Module 16 (Audit logs, historical data preservation)
--
-- Audit rows are written only by a SECURITY DEFINER trigger. No API role can
-- insert, update or delete them. No foreign keys: audit history must survive
-- any later change to the referenced records.
-- =============================================================================

create table public.audit_events (
  id               bigint generated always as identity primary key,
  occurred_at      timestamptz not null default now(),
  actor_id         uuid,
  actor_role       text not null default current_user,
  organisation_id  uuid,
  action           text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  table_name       text not null,
  record_id        text,
  changed_fields   text[],
  old_data         jsonb,
  new_data         jsonb
);
comment on table public.audit_events is
  'Append-only change history for governed tables. Written by private.audit_row_change().';

create index audit_events_org_time_idx on public.audit_events (organisation_id, occurred_at desc);
create index audit_events_record_idx on public.audit_events (table_name, record_id);
create index audit_events_actor_idx on public.audit_events (actor_id, occurred_at desc);

-- Block any modification, even by table owner paths that bypass RLS.
create or replace function private.audit_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_events is append-only' using errcode = '42501';
end;
$$;

create trigger audit_events_no_update before update or delete on public.audit_events
  for each row execute function private.audit_events_immutable();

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
    (actor_id, actor_role, organisation_id, action, table_name, record_id, changed_fields, old_data, new_data)
  values
    (auth.uid(), coalesce(auth.role(), session_user::text), v_org, tg_op, tg_table_name,
     coalesce(v_row ->> 'id', v_row ->> 'key', concat_ws(':', v_row ->> 'role_id', v_row ->> 'permission_id')),
     v_changed, v_old, v_new);
  return null;
end;
$$;
revoke execute on function private.audit_row_change() from public, anon, authenticated;

create trigger organisations_audit after insert or update or delete on public.organisations
  for each row execute function private.audit_row_change();
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change();
create trigger roles_audit after insert or update or delete on public.roles
  for each row execute function private.audit_row_change();
create trigger role_permissions_audit after insert or update or delete on public.role_permissions
  for each row execute function private.audit_row_change();
create trigger organisation_memberships_audit after insert or update or delete on public.organisation_memberships
  for each row execute function private.audit_row_change();
create trigger membership_roles_audit after insert or update or delete on public.membership_roles
  for each row execute function private.audit_row_change();
create trigger system_settings_audit after insert or update or delete on public.system_settings
  for each row execute function private.audit_row_change();

revoke all on public.audit_events from anon, authenticated;
grant select on public.audit_events to authenticated;

alter table public.audit_events enable row level security;

create policy audit_events_select on public.audit_events
  for select to authenticated
  using (
    private.has_platform_permission('audit.read')
    or (organisation_id is not null and private.has_permission('audit.read', organisation_id))
  );
