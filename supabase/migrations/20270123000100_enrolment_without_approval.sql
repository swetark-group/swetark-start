-- Phase 68: no administrator approval of course enrolment (PD-05.2 changed, proposed design: the Project Authority's request in chat).
--   * A person whose profile is approved (PD-13.9, unchanged) is enrolled the moment they ask: the enrolment is created and made
--     active in the same call, so the draft invoice (PD-13.7) is still created by the existing trigger on the status change.
--   * The programme capacity is still enforced, now at enrolment time: a full programme refuses the enrolment.
--   * No "enrolment requested" notification to administrators any more: there is nothing for them to decide.
--   * Any enrolment still waiting for a decision is made active, so nobody is left stuck.
--   * public.decide_enrolment is kept (nothing in the application calls it) and only works on a "requested" enrolment, which can no
--     longer be created. Nothing is dropped.

create or replace function public.request_enrolment(p_programme_id uuid)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_row public.enrolments; v_approval text; v_taken integer;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not coalesce(private.has_permission('learning.enrol', v_org), false) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select approval_status into v_approval from public.profiles where id = auth.uid();
  if v_approval is distinct from 'approved' then
    raise exception 'Your profile must be approved by an administrator before you can enrol' using errcode = '42501';
  end if;
  -- Lock the programme so two people cannot take the last place at the same moment.
  select * into v_prog from public.programmes where id = p_programme_id for update;
  if v_prog.id is null or v_prog.status <> 'published' then
    raise exception 'This programme is not open for enrolment' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments
              where programme_id = p_programme_id and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  if v_prog.capacity is not null then
    select count(*) into v_taken from public.enrolments where programme_id = p_programme_id and status = 'active';
    if v_taken >= v_prog.capacity then
      raise exception 'The programme is full' using errcode = '23514';
    end if;
  end if;
  insert into public.enrolments (programme_id, participant_id, organisation_id)
  values (p_programme_id, auth.uid(), v_org) returning * into v_row;
  -- Active at once. The status change is what drafts the invoice.
  update public.enrolments
     set status = 'active', decided_at = now(), decision_reason = 'Enrolled automatically (no approval step)'
   where id = v_row.id returning * into v_row;
  return v_row;
end;
$$;

-- Enrolments that were still waiting for a decision when the approval step was removed.
update public.enrolments
   set status = 'active', decided_at = now(), decision_reason = 'Made active when enrolment approval was removed'
 where status = 'requested';
