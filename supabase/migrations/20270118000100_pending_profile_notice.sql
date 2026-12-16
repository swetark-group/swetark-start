-- Phase 59 (proposed design PD-13.9): tell the administrators who may approve profiles when a new person is waiting.
create or replace function private.notify_new_pending_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_org uuid; v_name text; v_pending boolean; v_role text;
begin
  select r.code into v_role from public.roles r where r.id = new.role_id;
  if v_role is distinct from 'participant' then return new; end if;
  select m.user_id, m.organisation_id into v_user, v_org from public.organisation_memberships m where m.id = new.membership_id;
  select p.full_name, p.approval_status = 'pending' into v_name, v_pending from public.profiles p where p.id = v_user;
  if coalesce(v_pending, false) then
    perform private.notify_org_managers(v_org, 'admin.roles.assign', 'profile.pending',
      'New profile waiting for approval: ' || coalesce(v_name, 'a new person'), '/admin/profile-approvals');
  end if;
  return new;
end;
$$;
revoke execute on function private.notify_new_pending_profile() from public, anon, authenticated;
create trigger membership_roles_notify_pending_profile after insert on public.membership_roles
  for each row execute function private.notify_new_pending_profile();
