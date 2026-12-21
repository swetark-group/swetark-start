-- Partner students get partner courses free (proposed design, the Project Authority's request in chat of 21 Dec 2026; NOT an approved numbered decision).
--   * Every partnership has a registration code. A person who signs up with it, or enters it later, is linked to the partnership as a
--     PENDING partner student. An administrator who manages enrolments approves (or declines) them; nobody makes themselves a partner student.
--   * An approved partner student gets the programmes linked to that ACTIVE partnership free (a zero invoice is drafted; no UPI payment).
--     Dates: the partnership term and the student's valid-until date (set to the partnership end date on approval) both apply.
--   * One rule decides "free": private.course_free_reason(user, programme) = 'student' (free-for-students course and an approved student),
--     'partner' (approved partner student of an active partnership that covers the programme), or null (pays the fee).
--   * A partner sees only the names and status of its own students (never e-mail, documents, scores or notes).

-- ---- registration code on a partnership
alter table public.partnerships add column registration_code text unique
  check (registration_code is null or registration_code ~ '^[A-F0-9]{10}$');

create or replace function private.new_registration_code()
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.partnerships where registration_code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke execute on function private.new_registration_code() from public, anon, authenticated;

create or replace function private.set_registration_code()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.registration_code is null then new.registration_code := private.new_registration_code(); end if;
  return new;
end;
$$;
revoke execute on function private.set_registration_code() from public, anon, authenticated;
create trigger partnerships_registration_code before insert on public.partnerships
  for each row execute function private.set_registration_code();
update public.partnerships set registration_code = private.new_registration_code() where registration_code is null;

create or replace function public.rotate_partnership_code(p_partnership uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not coalesce(private.has_permission('partnerships.manage', null), false) then
    raise exception 'Not authorised to manage partnerships' using errcode = '42501';
  end if;
  v_code := private.new_registration_code();
  update public.partnerships set registration_code = v_code where id = p_partnership;
  if not found then raise exception 'Partnership not found' using errcode = 'P0002'; end if;
  return v_code;
end;
$$;

-- ---- the link between a person and a partnership
create table public.partnership_students (
  id              uuid primary key default gen_random_uuid(),
  partnership_id  uuid not null references public.partnerships (id) on delete restrict,
  user_id         uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'ended')),
  valid_until     date,
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_note   text check (decision_note is null or char_length(decision_note) <= 1000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create unique index partnership_students_open_uk on public.partnership_students (partnership_id, user_id)
  where status in ('pending', 'approved');
create index partnership_students_partnership_idx on public.partnership_students (partnership_id);
create index partnership_students_user_idx on public.partnership_students (user_id);
create index partnership_students_org_idx on public.partnership_students (organisation_id);
create index partnership_students_decided_by_idx on public.partnership_students (decided_by);
create index partnership_students_created_by_idx on public.partnership_students (created_by);
create index partnership_students_updated_by_idx on public.partnership_students (updated_by);
create trigger partnership_students_metadata before insert or update on public.partnership_students
  for each row execute function private.set_record_metadata();
create trigger partnership_students_audit after insert or update or delete on public.partnership_students
  for each row execute function private.audit_row_change();

alter table public.partnership_students enable row level security;
revoke all on public.partnership_students from anon, authenticated;
grant select on public.partnership_students to authenticated;
create policy partnership_students_select on public.partnership_students for select to authenticated
  using (user_id = (select auth.uid())
         or coalesce(private.has_permission('learning.enrolments.manage', organisation_id), false));

-- ---- joining with a code (also used by sign-up). p_raise = false: quietly do nothing when the code does not work.
create or replace function private.request_partnership_student(p_user uuid, p_code text, p_raise boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_p public.partnerships; v_id uuid; v_name text; v_partner text;
begin
  select * into v_p from public.partnerships
   where registration_code = upper(btrim(coalesce(p_code, ''))) and status = 'active'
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
  if exists (select 1 from public.partnership_students where partnership_id = v_p.id and user_id = p_user and status in ('pending', 'approved')) then
    if p_raise then raise exception 'You are already linked to this partner' using errcode = '23505'; end if;
    return null;
  end if;
  insert into public.partnership_students (partnership_id, user_id, organisation_id, created_by)
  values (v_p.id, p_user, v_org, p_user) returning id into v_id;
  select full_name into v_name from public.profiles where id = p_user;
  select name into v_partner from public.organisations where id = v_p.organisation_id;
  perform private.notify_org_managers(v_org, 'learning.enrolments.manage', 'partner_student.requested',
    'Partner student request: ' || coalesce(v_name, 'a participant') || ' (' || coalesce(v_partner, 'partner') || ')', '/admin/partnerships');
  return v_id;
end;
$$;
revoke execute on function private.request_partnership_student(uuid, text, boolean) from public, anon, authenticated;

create or replace function public.join_partnership(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  return private.request_partnership_student(auth.uid(), p_code, true);
end;
$$;

-- A sign-up can carry a partner code in its metadata. It creates a PENDING request, never free access.
create or replace function private.handle_partner_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'partner_code', '') <> '' then
    perform private.request_partnership_student(new.id, new.raw_user_meta_data ->> 'partner_code', false);
  end if;
  return new;
end;
$$;
revoke execute on function private.handle_partner_signup() from public, anon, authenticated;
create trigger on_auth_user_created_partner
  after insert on auth.users
  for each row execute function private.handle_partner_signup();

-- ---- decisions
create or replace function public.decide_partnership_student(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.partnership_students; v_p public.partnerships; v_partner text;
begin
  select * into v_s from public.partnership_students where id = p_id for update;
  if v_s.id is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('learning.enrolments.manage', v_s.organisation_id), false) then
    raise exception 'Not authorised to decide partner students' using errcode = '42501';
  end if;
  if v_s.user_id = auth.uid() then raise exception 'You cannot decide your own request' using errcode = '42501'; end if;
  if v_s.status <> 'pending' then raise exception 'Only a pending request can be decided' using errcode = '23514'; end if;
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required to decline' using errcode = '22023';
  end if;
  select * into v_p from public.partnerships where id = v_s.partnership_id;
  select name into v_partner from public.organisations where id = v_p.organisation_id;
  update public.partnership_students
     set status = case when p_approve then 'approved' else 'rejected' end,
         valid_until = case when p_approve then v_p.ends_on else null end,
         decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = v_s.id;
  if p_approve then
    perform private.notify(v_s.user_id, 'partner_student.approved', 'You are a partner student: ' || coalesce(v_partner, 'partner'),
      'The courses of this partnership are now free for you.', '/participant/learning');
  else
    perform private.notify(v_s.user_id, 'partner_student.rejected', 'Partner request not approved',
      left(btrim(p_note), 300), '/participant/learning');
  end if;
end;
$$;

create or replace function public.end_partnership_student(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.partnership_students;
begin
  select * into v_s from public.partnership_students where id = p_id for update;
  if v_s.id is null then raise exception 'Record not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('learning.enrolments.manage', v_s.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_s.status <> 'approved' then raise exception 'Only an approved partner student can be ended' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  update public.partnership_students set status = 'ended', decided_by = auth.uid(), decided_at = now(),
         decision_note = btrim(p_reason) where id = v_s.id;
end;
$$;

-- ---- reading
create or replace function public.my_partnerships()
returns table (id uuid, partnership_id uuid, partner_name text, status text, valid_until date, decision_note text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.partnership_id, o.name::text, s.status, s.valid_until, s.decision_note, s.created_at
    from public.partnership_students s
    join public.partnerships p on p.id = s.partnership_id
    join public.organisations o on o.id = p.organisation_id
   where s.user_id = auth.uid()
   order by s.created_at desc;
$$;

-- Administrators see name and e-mail; the partner's own users see only name and status.
create or replace function public.partnership_students_list(p_partnership uuid)
returns table (id uuid, student_name text, student_email text, status text, valid_until date, decision_note text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, pr.full_name::text,
         case when coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false) then pr.email::text end,
         s.status, s.valid_until,
         case when coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false) then s.decision_note end,
         s.created_at
    from public.partnership_students s
    join public.partnerships p on p.id = s.partnership_id
    join public.profiles pr on pr.id = s.user_id
   where s.partnership_id = p_partnership
     and (coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false)
          or coalesce(private.has_permission('partner.workspace.access', p.organisation_id), false))
   order by s.created_at desc;
$$;

-- ---- the one rule for "free"
create or replace function private.course_free_reason(p_user uuid, p_programme uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.programmes g where g.id = p_programme and g.free_for_students) and private.is_student(p_user)
      then 'student'
    when exists (
      select 1 from public.partnership_students s
        join public.partnerships pt on pt.id = s.partnership_id and pt.status = 'active'
             and (pt.starts_on is null or pt.starts_on <= current_date) and (pt.ends_on is null or pt.ends_on >= current_date)
        join public.partnership_programmes pp on pp.partnership_id = pt.id and pp.status = 'active' and pp.programme_id = p_programme
       where s.user_id = p_user and s.status = 'approved' and (s.valid_until is null or s.valid_until >= current_date))
      then 'partner'
  end;
$$;
revoke execute on function private.course_free_reason(uuid, uuid) from public, anon, authenticated;

-- Which published programmes are free for the signed-in person, and why (the screens use this to hide the payment).
create or replace function public.my_free_programmes()
returns table (programme_id uuid, reason text, partner_name text)
language sql stable security definer set search_path = '' as $$
  select g.id, r.reason,
         case when r.reason = 'partner' then (
           select o.name::text from public.partnership_students s
             join public.partnerships pt on pt.id = s.partnership_id and pt.status = 'active'
             join public.partnership_programmes pp on pp.partnership_id = pt.id and pp.status = 'active' and pp.programme_id = g.id
             join public.organisations o on o.id = pt.organisation_id
            where s.user_id = auth.uid() and s.status = 'approved' order by s.created_at limit 1) end
    from public.programmes g
    cross join lateral (select private.course_free_reason(auth.uid(), g.id) as reason) r
   where g.status = 'published' and r.reason is not null and auth.uid() is not null;
$$;

-- ---- drafting the enrolment invoice and starting a UPI order both use the one rule
create or replace function private.draft_enrolment_invoice(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee public.programme_fees; v_prog public.programmes; v_inv uuid; v_reason text;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then return null; end if;
  select * into v_fee from public.programme_fees
   where programme_id = v_e.programme_id and status = 'active'
   order by (organisation_id = v_e.organisation_id) desc, created_at desc limit 1;
  if v_fee.id is null then return null; end if;
  if exists (select 1 from public.invoices where enrolment_id = v_e.id and status <> 'void') then return null; end if;
  select * into v_prog from public.programmes where id = v_e.programme_id;
  v_reason := private.course_free_reason(v_e.participant_id, v_e.programme_id);
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, tax_rate_id, created_by)
  values (v_fee.organisation_id, v_e.participant_id, v_e.id, v_fee.currency,
          (select t.id from public.tax_rates t where t.id = v_fee.tax_rate_id and t.status = 'active'), auth.uid()) returning id into v_inv;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
  values (v_inv,
          left('Programme fee: ' || v_prog.name
               || case v_reason when 'student' then ' (free for students)' when 'partner' then ' (free through partner)' else '' end, 300),
          1, case when v_reason is not null then 0 else v_fee.amount end);
  perform private.notify_org_managers(v_fee.organisation_id, 'commercial.manage', 'invoice.drafted',
    'Draft invoice ready: ' || v_prog.name, '/finance/invoices');
  return v_inv;
end;
$$;

create or replace function public.upi_trial_create_order(p_programme uuid, p_state_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_price public.upi_trial_prices; v_p public.profiles; v_set public.upi_trial_settings; v_row public.upi_trial_orders;
  v_reason text;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.upi_trial_enabled() then raise exception 'UPI payment is not switched on' using errcode = '55000'; end if;
  if not private.upi_trial_state_ok(p_state_code) then raise exception 'Choose your state' using errcode = '22023'; end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not coalesce(private.has_permission('learning.enrol', v_org), false) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select * into v_p from public.profiles where id = auth.uid();
  if v_p.approval_status is distinct from 'approved' then
    raise exception 'Your profile must be approved by an administrator before you can enrol' using errcode = '42501';
  end if;
  select * into v_set from public.upi_trial_settings;
  if v_set.qr_path is null and (v_set.upi_id is null or v_set.business_name is null) then
    raise exception 'UPI payment is not set up yet' using errcode = '55000';
  end if;
  select * into v_prog from public.programmes where id = p_programme;
  select * into v_price from public.upi_trial_prices where programme_id = p_programme and active;
  if v_prog.id is null or v_prog.status <> 'published' or v_price.programme_id is null then
    raise exception 'This programme cannot be bought online' using errcode = '23514';
  end if;
  v_reason := private.course_free_reason(auth.uid(), p_programme);
  if v_reason = 'student' then
    raise exception 'This course is free for approved students. Use the Enrol button; there is nothing to pay' using errcode = '23514';
  elsif v_reason = 'partner' then
    raise exception 'This course is free for you through your university or partner. Use the Enrol button; there is nothing to pay' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments where programme_id = p_programme and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  perform private.upi_trial_expire_stale(auth.uid());
  select * into v_row from public.upi_trial_orders
   where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
  if v_row.id is null then
    begin
      insert into public.upi_trial_orders (student_id, student_name, student_email, state_code, programme_id, programme_name, amount_paise, tax_percent)
      values (auth.uid(), v_p.full_name, v_p.email, p_state_code, p_programme, v_prog.name, v_price.price_paise, v_price.tax_percent) returning * into v_row;
    exception when unique_violation then
      select * into v_row from public.upi_trial_orders
       where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
    end;
  end if;
  return private.upi_trial_order_json(v_row, true);
end;
$$;

-- ---- grants (a new signature or function needs its own)
do $$
declare f text;
begin
  foreach f in array array['public.rotate_partnership_code(uuid)', 'public.join_partnership(text)',
    'public.decide_partnership_student(uuid, boolean, text)', 'public.end_partnership_student(uuid, text)',
    'public.my_partnerships()', 'public.partnership_students_list(uuid)', 'public.my_free_programmes()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
