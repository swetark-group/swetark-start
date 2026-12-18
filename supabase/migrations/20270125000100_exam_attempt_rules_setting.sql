-- Phase 70: change the number of attempts and the gap between them from the application (PD-08.9, proposed design).
-- The two numbers already exist on every drawn final exam (Phase 69). This adds the way to change them.
create or replace function public.set_exam_attempt_rules(p_programme_id uuid, p_max_attempts integer, p_gap_days integer)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('assessment.manage', null), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if p_max_attempts is null or p_max_attempts not between 1 and 20 then
    raise exception 'Attempts allowed must be between 1 and 20' using errcode = '22023';
  end if;
  if p_gap_days is null or p_gap_days not between 0 and 365 then
    raise exception 'Days between attempts must be between 0 and 365' using errcode = '22023';
  end if;
  update public.assessments
     set max_attempts = p_max_attempts, attempt_gap_days = p_gap_days
   where programme_id = p_programme_id and draw_count is not null;
  if not found then
    raise exception 'This programme has no final exam yet' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.set_exam_attempt_rules(uuid, integer, integer) from public, anon;
grant execute on function public.set_exam_attempt_rules(uuid, integer, integer) to authenticated;
