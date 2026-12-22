-- When a partnership's end date changes, students already approved under it keep the same end date.
-- Before this, valid_until was copied from the partnership's end date at approval time and never updated,
-- so extending a partnership did not extend free access for students approved earlier.
-- Proposed design PD-07.5 extension, not an approved numbered decision. No table or column is added or removed.

create or replace function private.sync_partner_student_term()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.partnership_students
     set valid_until = new.ends_on
   where partnership_id = new.id
     and status = 'approved'
     and valid_until is distinct from new.ends_on;
  return new;
end;
$$;
revoke execute on function private.sync_partner_student_term() from public, anon, authenticated;

create trigger sync_partner_student_term
  after update of ends_on on public.partnerships
  for each row
  when (old.ends_on is distinct from new.ends_on)
  execute function private.sync_partner_student_term();
