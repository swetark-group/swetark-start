-- Joining with a partner code now makes a person an approved partner student at once (proposed design PD-07.7, the Project Authority's
-- answer in chat of 22 Dec 2026: students with the partner code join at once, with no approval; NOT an approved numbered decision).
--   * Before: a code created a PENDING request that an administrator approved (PD-07.5). Now it creates an APPROVED link straight away.
--   * Unchanged: the partnership must be active and inside its term; the end date follows the partnership; an administrator can end a
--     student with a reason and issue a new code at any time (the old code stops working).
--   * A person an administrator declined or ended is not joined again by the code; they are told to contact the administrator.
--   * Requests that are still pending (made before this change) stay pending until an administrator decides them, or the person enters
--     the code again, which approves them.
--   * Administrators are told when someone joins, so they can see who is using the code.

create or replace function private.request_partnership_student(p_user uuid, p_code text, p_raise boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_p public.partnerships; v_id uuid; v_name text; v_partner text; v_old public.partnership_students;
begin
  select * into v_p from public.partnerships
   where registration_code = upper(btrim(coalesce(p_code, ''))) and status = 'active'
     and (starts_on is null or starts_on <= current_date)
     and (ends_on is null or ends_on >= current_date);
  if v_p.id is null then
    if p_raise then raise exception 'That code is not valid or the partnership is not active' using errcode = '22023'; end if;
    return null;
  end if;
  v_org := private.passport_organisation(p_user);
  if v_org is null then
    if p_raise then raise exception 'Only registered participants can join through a partner' using errcode = '42501'; end if;
    return null;
  end if;

  select * into v_old from public.partnership_students
   where partnership_id = v_p.id and user_id = p_user order by created_at desc limit 1;
  if v_old.id is not null and v_old.status = 'approved' then
    if p_raise then raise exception 'You are already linked to this partner' using errcode = '23505'; end if;
    return null;
  end if;
  if v_old.id is not null and v_old.status in ('rejected', 'ended') then
    if p_raise then
      raise exception 'An administrator has closed your earlier link with this partner. Please contact the administrator' using errcode = '42501';
    end if;
    return null;
  end if;

  if v_old.id is not null and v_old.status = 'pending' then
    update public.partnership_students
       set status = 'approved', valid_until = v_p.ends_on, joined_via = 'code', decided_at = now(),
           decision_note = 'Approved automatically: the partner code was entered'
     where id = v_old.id returning id into v_id;
  else
    insert into public.partnership_students
      (partnership_id, user_id, organisation_id, status, valid_until, joined_via, decided_at, decision_note, created_by)
    values (v_p.id, p_user, v_org, 'approved', v_p.ends_on, 'code', now(),
            'Approved automatically: the partner code was entered', p_user)
    returning id into v_id;
  end if;

  select full_name into v_name from public.profiles where id = p_user;
  select name into v_partner from public.organisations where id = v_p.organisation_id;
  perform private.notify(p_user, 'partner_student.approved', 'You are a partner student: ' || coalesce(v_partner, 'partner'),
    'The courses of this partnership are now free for you.', '/participant/learning');
  perform private.notify_org_managers(v_org, 'learning.enrolments.manage', 'partner_student.joined',
    'Partner student joined with the code: ' || coalesce(v_name, 'a participant') || ' (' || coalesce(v_partner, 'partner') || ')',
    '/admin/partnerships');
  return v_id;
end;
$$;
revoke execute on function private.request_partnership_student(uuid, text, boolean) from public, anon, authenticated;
