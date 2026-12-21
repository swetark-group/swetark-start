-- One fee per course (proposed design, the Project Authority's request in chat; NOT an approved numbered decision).
--   * The fee an administrator types under Finance -> Fees and tax (or when creating a course) is also the UPI price:
--     what the student pays, GST included. Saving the fee saves the UPI price; a fee of 0 switches the UPI price off.
--   * Setting a UPI price on the UPI page also writes the fee, so the two never differ.
--   * An approved student on a free-for-students course cannot start a UPI payment (the server refuses it);
--     the app shows the normal free Enrol button instead.

-- ---- fee -> UPI price (INR only; UPI pays in rupees)
create or replace function private.sync_upi_price_from_fee(p_programme uuid, p_currency text, p_amount numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_currency is distinct from 'INR' then return; end if;
  if p_amount = 0 then
    update public.upi_trial_prices set active = false, updated_at = now(), updated_by = auth.uid()
     where programme_id = p_programme and active;
    return;
  end if;
  if p_amount < 1 then
    raise exception 'A fee must be 0 (free) or at least 1 rupee so that it can be paid by UPI' using errcode = '22023';
  end if;
  if p_amount > 1000000 then
    raise exception 'A fee above 10,00,000 rupees cannot be paid by UPI' using errcode = '22023';
  end if;
  insert into public.upi_trial_prices (programme_id, price_paise, active, updated_by)
  values (p_programme, round(p_amount * 100)::integer, true, auth.uid())
  on conflict (programme_id) do update
    set price_paise = excluded.price_paise, active = true, updated_at = now(), updated_by = auth.uid();
end;
$$;
revoke execute on function private.sync_upi_price_from_fee(uuid, text, numeric) from public, anon, authenticated;

-- ---- UPI price -> fee (kept under the root organisation so every organisation's enrolment finds it)
create or replace function private.sync_fee_from_upi_price(p_programme uuid, p_paise integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_amount numeric := round(p_paise / 100.0, 2);
begin
  if exists (select 1 from public.programme_fees where programme_id = p_programme and currency = 'INR' and status = 'active' and amount = v_amount) then
    return;
  end if;
  select id into v_org from public.organisations where is_root limit 1;
  if v_org is null then return; end if;
  update public.programme_fees set status = 'inactive'
   where organisation_id = v_org and programme_id = p_programme and currency = 'INR' and status = 'active';
  insert into public.programme_fees (organisation_id, programme_id, currency, amount, created_by)
  values (v_org, p_programme, 'INR', v_amount, auth.uid());
end;
$$;
revoke execute on function private.sync_fee_from_upi_price(uuid, integer) from public, anon, authenticated;

-- ---- Finance: saving a fee also saves the UPI price
create or replace function public.set_programme_fee(p_org uuid, p_programme uuid, p_currency text, p_amount numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.has_permission('commercial.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 0 or upper(btrim(coalesce(p_currency, ''))) !~ '^[A-Z]{3}$' then
    raise exception 'Enter a fee of zero or more and a three-letter currency' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme) then raise exception 'Programme not found' using errcode = 'P0002'; end if;
  update public.programme_fees set status = 'inactive'
   where organisation_id = p_org and programme_id = p_programme and currency = upper(btrim(p_currency)) and status = 'active';
  insert into public.programme_fees (organisation_id, programme_id, currency, amount, created_by)
  values (p_org, p_programme, upper(btrim(p_currency)), round(p_amount, 2), auth.uid()) returning id into v_id;
  perform private.sync_upi_price_from_fee(p_programme, upper(btrim(p_currency)), round(p_amount, 2));
  return v_id;
end;
$$;

-- ---- Finance: removing the (last) rupee fee also switches the UPI price off
create or replace function public.retire_programme_fee(p_fee_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_programme uuid; v_currency text;
begin
  select organisation_id, programme_id, currency into v_org, v_programme, v_currency from public.programme_fees where id = p_fee_id;
  if v_org is null or not private.has_permission('commercial.manage', v_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  update public.programme_fees set status = 'inactive' where id = p_fee_id;
  if v_currency = 'INR' and not exists (
    select 1 from public.programme_fees where programme_id = v_programme and currency = 'INR' and status = 'active'
  ) then
    update public.upi_trial_prices set active = false, updated_at = now(), updated_by = auth.uid()
     where programme_id = v_programme and active;
  end if;
end;
$$;

-- ---- UPI page: setting an active price also writes the fee
create or replace function public.set_upi_trial_price(p_programme uuid, p_paise integer, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can set trial prices' using errcode = '42501';
  end if;
  if p_paise is null or p_paise < 100 or p_paise > 100000000 or p_active is null then
    raise exception 'Enter a price of at least 1 rupee' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  insert into public.upi_trial_prices (programme_id, price_paise, active, updated_by)
  values (p_programme, p_paise, p_active, auth.uid())
  on conflict (programme_id) do update set price_paise = excluded.price_paise, active = excluded.active, updated_at = now(), updated_by = auth.uid();
  if p_active then
    perform private.sync_fee_from_upi_price(p_programme, p_paise);
  end if;
end;
$$;

-- ---- an approved student on a free-for-students course does not pay by UPI
create or replace function public.upi_trial_create_order(p_programme uuid, p_state_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_price public.upi_trial_prices; v_p public.profiles; v_set public.upi_trial_settings; v_row public.upi_trial_orders;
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
  if v_prog.free_for_students and private.is_student(auth.uid()) then
    raise exception 'This course is free for approved students. Use the Enrol button; there is nothing to pay' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments where programme_id = p_programme and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  perform private.upi_trial_expire_stale(auth.uid());
  select * into v_row from public.upi_trial_orders
   where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
  if v_row.id is null then
    begin
      insert into public.upi_trial_orders (student_id, student_name, student_email, state_code, programme_id, programme_name, amount_paise)
      values (auth.uid(), v_p.full_name, v_p.email, p_state_code, p_programme, v_prog.name, v_price.price_paise) returning * into v_row;
    exception when unique_violation then
      select * into v_row from public.upi_trial_orders
       where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
    end;
  end if;
  return private.upi_trial_order_json(v_row, true);
end;
$$;
