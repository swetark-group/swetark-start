-- Course fee without tax, a tax rate, and the total (proposed design, the Project Authority's request in chat; NOT an approved numbered decision).
--   * The programme fee is entered WITHOUT tax. A tax rate (one of the saved GST rates) is chosen with it; the total = fee + tax.
--   * The TOTAL is the UPI price (what the student pays). The UPI tax invoice splits that total with the same rate
--     (it used to assume 18% always).
--   * A draft invoice made from an enrolment starts with the fee's tax rate.
--   * The UPI page sets the same fee (fee, tax, total) through the same function.

-- ---- columns
alter table public.programme_fees
  add column tax_rate_id  uuid references public.tax_rates (id) on delete restrict,
  add column tax_name     text,
  add column tax_percent  numeric(5, 2) not null default 0 check (tax_percent between 0 and 100),
  add column total_amount numeric(14, 2);
update public.programme_fees set total_amount = amount where total_amount is null;
alter table public.programme_fees alter column total_amount set not null;
alter table public.programme_fees add constraint programme_fees_total_ck check (total_amount >= amount);
create index programme_fees_tax_rate_idx on public.programme_fees (tax_rate_id);

-- the rate that applies to a UPI price, to each order (a snapshot) and to each UPI invoice; 18 is what was always assumed before
alter table public.upi_trial_prices   add column tax_percent numeric(5, 2) not null default 18 check (tax_percent between 0 and 100);
alter table public.upi_trial_orders   add column tax_percent numeric(5, 2) not null default 18 check (tax_percent between 0 and 100);
alter table public.upi_trial_invoices add column tax_percent numeric(5, 2) not null default 18 check (tax_percent between 0 and 100);

-- ---- GST split of a tax-INCLUSIVE total, in paise, at any rate. taxable = round(total x 100 / (100 + rate)) half up; tax = total - taxable.
-- Same state: CGST and SGST (the odd paisa goes to SGST). Otherwise IGST.
create or replace function private.upi_trial_gst_split(p_total integer, p_same_state boolean, p_percent numeric)
returns table (taxable integer, cgst integer, sgst integer, igst integer)
language plpgsql immutable set search_path = '' as $$
declare v_taxable integer; v_gst integer;
begin
  v_taxable := floor(p_total * 100 / (100 + p_percent) + 0.5)::integer;
  v_gst := p_total - v_taxable;
  if p_same_state then
    return query select v_taxable, v_gst / 2, v_gst - v_gst / 2, 0;
  else
    return query select v_taxable, 0, 0, v_gst;
  end if;
end;
$$;
revoke execute on function private.upi_trial_gst_split(integer, boolean, numeric) from public, anon, authenticated;

-- the old two-argument form keeps working (18%)
create or replace function private.upi_trial_gst_split(p_total integer, p_same_state boolean)
returns table (taxable integer, cgst integer, sgst integer, igst integer)
language sql immutable set search_path = '' as $$
  select s.taxable, s.cgst, s.sgst, s.igst from private.upi_trial_gst_split(p_total, p_same_state, 18::numeric) s;
$$;

-- ---- order JSON carries the rate
create or replace function private.upi_trial_order_json(o public.upi_trial_orders, p_with_pay boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_set public.upi_trial_settings; v_status text; v_inv uuid;
begin
  v_status := case when o.status = 'awaiting_payment' and o.expires_at <= now() then 'expired' else o.status end;
  select id into v_inv from public.upi_trial_invoices where order_id = o.id;
  select * into v_set from public.upi_trial_settings;
  return jsonb_build_object(
    'id', o.id, 'order_ref', o.order_ref, 'status', v_status, 'programme_id', o.programme_id, 'programme_name', o.programme_name,
    'student_name', o.student_name, 'student_email', o.student_email, 'state_code', o.state_code, 'amount_paise', o.amount_paise,
    'tax_percent', o.tax_percent,
    'utr', o.utr, 'attempts', o.attempts, 'attempts_left', greatest(5 - o.attempts, 0), 'reject_reason', o.reject_reason,
    'created_at', o.created_at, 'expires_at', o.expires_at, 'submitted_at', o.submitted_at, 'decided_at', o.decided_at,
    'enrolment_id', o.enrolment_id, 'invoice_id', v_inv,
    'paid_name', o.paid_name, 'paid_amount_paise', o.paid_amount_paise, 'proof_path', o.proof_path, 'proof_name', o.proof_name,
    'pay', case when p_with_pay and v_status = 'awaiting_payment'
                then jsonb_build_object('pa', v_set.upi_id, 'pn', v_set.business_name, 'qr_path', v_set.qr_path) else null end);
end;
$$;

-- ---- approving an order splits the total with the order's rate
create or replace function public.upi_trial_approve(p_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_o public.upi_trial_orders; v_set public.upi_trial_settings; v_org uuid; v_e public.enrolments; v_prog public.programmes;
  v_taken integer; v_fy text; v_seq integer; v_split record; v_inv public.upi_trial_invoices;
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can approve a UPI order' using errcode = '42501';
  end if;
  select * into v_o from public.upi_trial_orders where id = p_order for update;
  if v_o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if v_o.status <> 'pending_review' then raise exception 'Only an order under review can be approved' using errcode = '23514'; end if;
  select * into v_set from public.upi_trial_settings;
  if v_set.gstin is null or v_set.business_name is null or v_set.supplier_address is null or v_set.supplier_state_code is null then
    raise exception 'Fill in the business name, GSTIN, address and state in the UPI trial settings first' using errcode = '55000';
  end if;
  -- enrolment: the normal records, active at once
  v_org := private.passport_organisation(v_o.student_id);
  if v_org is null then raise exception 'The student has no organisation to enrol in' using errcode = '23514'; end if;
  select * into v_e from public.enrolments where programme_id = v_o.programme_id and participant_id = v_o.student_id and status in ('requested', 'active') limit 1;
  if v_e.id is null then
    select * into v_prog from public.programmes where id = v_o.programme_id for update;
    if v_prog.capacity is not null then
      select count(*) into v_taken from public.enrolments where programme_id = v_o.programme_id and status = 'active';
      if v_taken >= v_prog.capacity then raise exception 'The programme is full' using errcode = '23514'; end if;
    end if;
    insert into public.enrolments (programme_id, participant_id, organisation_id) values (v_o.programme_id, v_o.student_id, v_org) returning * into v_e;
  end if;
  if v_e.status <> 'active' then
    update public.enrolments set status = 'active', decided_by = auth.uid(), decided_at = now(),
           decision_reason = 'Paid by UPI; approved by the Super Administrator (UPI trial ' || v_o.order_ref || ')'
     where id = v_e.id returning * into v_e;
  end if;
  -- invoice number, sequential per financial year
  v_fy := private.upi_trial_fy(now());
  insert into public.upi_trial_invoice_counters (fy, last_seq) values (v_fy, 1)
  on conflict (fy) do update set last_seq = public.upi_trial_invoice_counters.last_seq + 1 returning last_seq into v_seq;
  select * into v_split from private.upi_trial_gst_split(v_o.amount_paise, v_o.state_code = v_set.supplier_state_code, v_o.tax_percent);
  insert into public.upi_trial_invoices (order_id, invoice_number, fy, seq, supplier_name, supplier_gstin, supplier_address, supplier_state_code,
                                         buyer_name, buyer_email, buyer_state_code, description, total_paise, taxable_paise, cgst_paise, sgst_paise, igst_paise, tax_percent)
  values (v_o.id, 'INV/' || v_fy || '/' || lpad(v_seq::text, 4, '0'), v_fy, v_seq, v_set.business_name, v_set.gstin, v_set.supplier_address, v_set.supplier_state_code,
          v_o.student_name, v_o.student_email, v_o.state_code, left('Programme fee: ' || v_o.programme_name, 300), v_o.amount_paise,
          v_split.taxable, v_split.cgst, v_split.sgst, v_split.igst, v_o.tax_percent) returning * into v_inv;
  update public.upi_trial_orders set status = 'paid', decided_at = now(), decided_by = auth.uid(), enrolment_id = v_e.id where id = v_o.id returning * into v_o;
  perform private.notify(v_o.student_id, 'upi_trial.approved', 'Payment approved: ' || v_o.programme_name, null, '/participant/upi-orders/' || v_o.id);
  return private.upi_trial_order_json(v_o, false);
end;
$$;

-- ---- the invoice JSON carries the rate
create or replace function public.upi_trial_get_invoice(p_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.upi_trial_orders; v_i public.upi_trial_invoices;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into v_o from public.upi_trial_orders where id = p_order;
  if v_o.id is null or (v_o.student_id <> auth.uid() and not coalesce(private.has_permission('platform.administer', null), false)) then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  select * into v_i from public.upi_trial_invoices where order_id = p_order;
  if v_i.id is null then raise exception 'There is no invoice for this order' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'invoice_number', v_i.invoice_number, 'issued_at', v_i.issued_at, 'sac', v_i.sac, 'description', v_i.description,
    'supplier_name', v_i.supplier_name, 'supplier_gstin', v_i.supplier_gstin, 'supplier_address', v_i.supplier_address,
    'supplier_state_code', v_i.supplier_state_code, 'buyer_name', v_i.buyer_name, 'buyer_email', v_i.buyer_email,
    'buyer_state_code', v_i.buyer_state_code, 'order_ref', v_o.order_ref, 'utr', v_o.utr,
    'total_paise', v_i.total_paise, 'taxable_paise', v_i.taxable_paise, 'cgst_paise', v_i.cgst_paise,
    'sgst_paise', v_i.sgst_paise, 'igst_paise', v_i.igst_paise, 'tax_percent', v_i.tax_percent);
end;
$$;

-- ---- starting an order copies the price's rate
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

-- ---- fee -> UPI price. The TOTAL (fee + tax) is the price. INR only; UPI pays in rupees.
create or replace function private.sync_upi_price_from_fee(p_programme uuid, p_currency text, p_total numeric, p_tax_percent numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_currency is distinct from 'INR' then return; end if;
  if p_total = 0 then
    update public.upi_trial_prices set active = false, updated_at = now(), updated_by = auth.uid()
     where programme_id = p_programme and active;
    return;
  end if;
  if p_total < 1 then
    raise exception 'The total (fee plus tax) must be 0 (free) or at least 1 rupee so that it can be paid by UPI' using errcode = '22023';
  end if;
  if p_total > 1000000 then
    raise exception 'A total above 10,00,000 rupees cannot be paid by UPI' using errcode = '22023';
  end if;
  insert into public.upi_trial_prices (programme_id, price_paise, active, tax_percent, updated_by)
  values (p_programme, round(p_total * 100)::integer, true, p_tax_percent, auth.uid())
  on conflict (programme_id) do update
    set price_paise = excluded.price_paise, active = true, tax_percent = excluded.tax_percent, updated_at = now(), updated_by = auth.uid();
end;
$$;
revoke execute on function private.sync_upi_price_from_fee(uuid, text, numeric, numeric) from public, anon, authenticated;
drop function private.sync_upi_price_from_fee(uuid, text, numeric);

-- ---- UPI price -> fee (only the older "set a price in paise" path uses this): fee = total without tax
create or replace function private.sync_fee_from_upi_price(p_programme uuid, p_paise integer, p_tax_percent numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_total numeric := round(p_paise / 100.0, 2);
begin
  if exists (select 1 from public.programme_fees where programme_id = p_programme and currency = 'INR' and status = 'active' and total_amount = v_total) then
    return;
  end if;
  select id into v_org from public.organisations where is_root limit 1;
  if v_org is null then return; end if;
  update public.programme_fees set status = 'inactive'
   where organisation_id = v_org and programme_id = p_programme and currency = 'INR' and status = 'active';
  insert into public.programme_fees (organisation_id, programme_id, currency, amount, tax_name, tax_percent, total_amount, created_by)
  values (v_org, p_programme, 'INR', round(v_total * 100 / (100 + p_tax_percent), 2),
          case when p_tax_percent > 0 then 'GST' end, p_tax_percent, v_total, auth.uid());
end;
$$;
revoke execute on function private.sync_fee_from_upi_price(uuid, integer, numeric) from public, anon, authenticated;
drop function private.sync_fee_from_upi_price(uuid, integer);

-- ---- Finance: the fee (without tax), the tax rate, and the total, saved together; the total becomes the UPI price
drop function public.set_programme_fee(uuid, uuid, text, numeric);
create or replace function public.set_programme_fee(p_org uuid, p_programme uuid, p_currency text, p_amount numeric, p_tax_rate uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_cur text := upper(btrim(coalesce(p_currency, ''))); v_name text; v_pct numeric := 0; v_total numeric;
begin
  if not private.has_permission('commercial.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 0 or v_cur !~ '^[A-Z]{3}$' then
    raise exception 'Enter a fee of zero or more and a three-letter currency' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme) then raise exception 'Programme not found' using errcode = 'P0002'; end if;
  if p_tax_rate is not null then
    select t.name, t.percent into v_name, v_pct from public.tax_rates t
     where t.id = p_tax_rate and t.status = 'active' and (t.organisation_id = p_org or t.organisation_id is null);
    if not found then raise exception 'That tax rate is not available for this organisation' using errcode = '23514'; end if;
  end if;
  v_total := round(round(p_amount, 2) * (100 + v_pct) / 100, 2);
  update public.programme_fees set status = 'inactive'
   where organisation_id = p_org and programme_id = p_programme and currency = v_cur and status = 'active';
  insert into public.programme_fees (organisation_id, programme_id, currency, amount, tax_rate_id, tax_name, tax_percent, total_amount, created_by)
  values (p_org, p_programme, v_cur, round(p_amount, 2), p_tax_rate, v_name, v_pct, v_total, auth.uid()) returning id into v_id;
  perform private.sync_upi_price_from_fee(p_programme, v_cur, v_total, v_pct);
  return v_id;
end;
$$;
revoke execute on function public.set_programme_fee(uuid, uuid, text, numeric, uuid) from public, anon;
grant execute on function public.set_programme_fee(uuid, uuid, text, numeric, uuid) to authenticated;

-- ---- UPI page: an older path that sets the price (the total, in paise) directly; keeps the price's rate (18% for a new price)
create or replace function public.set_upi_trial_price(p_programme uuid, p_paise integer, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_pct numeric;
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
  select tax_percent into v_pct from public.upi_trial_prices where programme_id = p_programme;
  v_pct := coalesce(v_pct, 18);
  insert into public.upi_trial_prices (programme_id, price_paise, active, tax_percent, updated_by)
  values (p_programme, p_paise, p_active, v_pct, auth.uid())
  on conflict (programme_id) do update set price_paise = excluded.price_paise, active = excluded.active, updated_at = now(), updated_by = auth.uid();
  if p_active then
    perform private.sync_fee_from_upi_price(p_programme, p_paise, v_pct);
  end if;
end;
$$;

-- ---- a draft invoice made from an enrolment starts with the fee's tax rate (the fee itself is without tax)
create or replace function private.draft_enrolment_invoice(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee public.programme_fees; v_prog public.programmes; v_inv uuid; v_free boolean;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then return null; end if;
  select * into v_fee from public.programme_fees
   where programme_id = v_e.programme_id and status = 'active'
   order by (organisation_id = v_e.organisation_id) desc, created_at desc limit 1;
  if v_fee.id is null then return null; end if;
  if exists (select 1 from public.invoices where enrolment_id = v_e.id and status <> 'void') then return null; end if;
  select * into v_prog from public.programmes where id = v_e.programme_id;
  v_free := v_prog.free_for_students and private.is_student(v_e.participant_id);
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, tax_rate_id, created_by)
  values (v_fee.organisation_id, v_e.participant_id, v_e.id, v_fee.currency,
          (select t.id from public.tax_rates t where t.id = v_fee.tax_rate_id and t.status = 'active'), auth.uid()) returning id into v_inv;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
  values (v_inv,
          left('Programme fee: ' || v_prog.name || case when v_free then ' (free for students)' else '' end, 300),
          1, case when v_free then 0 else v_fee.amount end);
  perform private.notify_org_managers(v_fee.organisation_id, 'commercial.manage', 'invoice.drafted',
    'Draft invoice ready: ' || v_prog.name, '/finance/invoices');
  return v_inv;
end;
$$;

-- ---- the one course that already has both a fee and a UPI price: the old fee was the GST-inclusive price, so
-- split it into fee + tax + the same total (no change to what a student pays or to invoices already issued)
update public.programme_fees f
   set tax_percent = p.tax_percent, tax_name = 'GST',
       total_amount = f.amount,
       amount = round(f.amount * 100 / (100 + p.tax_percent), 2)
  from public.upi_trial_prices p
 where p.programme_id = f.programme_id and f.currency = 'INR' and f.status = 'active' and p.active
   and p.tax_percent > 0 and p.price_paise = round(f.amount * 100);
