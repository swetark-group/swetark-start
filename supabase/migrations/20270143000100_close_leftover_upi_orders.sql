-- Leftover unpaid UPI orders (proposed design, the Project Authority's request in chat; NOT an approved numbered decision).
-- When a person becomes enrolled (requested or active) in a course, any UPI order of theirs for that course that is still
-- "awaiting payment" is closed (status expired), so it no longer shows as unpaid. Orders that were already sent for review
-- or paid are never touched. Also closes the ones that are already left over today.

create or replace function private.close_leftover_upi_orders()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('requested', 'active') then
    update public.upi_trial_orders
       set status = 'expired', reject_reason = 'Closed: you enrolled in this course without paying by UPI'
     where student_id = new.participant_id and programme_id = new.programme_id and status = 'awaiting_payment';
  end if;
  return new;
end;
$$;
revoke execute on function private.close_leftover_upi_orders() from public, anon, authenticated;

create trigger enrolments_close_leftover_upi_orders
  after insert or update of status on public.enrolments
  for each row execute function private.close_leftover_upi_orders();

update public.upi_trial_orders o
   set status = 'expired', reject_reason = 'Closed: you enrolled in this course without paying by UPI'
 where o.status = 'awaiting_payment'
   and exists (select 1 from public.enrolments e
                where e.participant_id = o.student_id and e.programme_id = o.programme_id and e.status in ('requested', 'active'));
