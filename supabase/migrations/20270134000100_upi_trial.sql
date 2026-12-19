-- UPI-TRIAL (temporary, fully removable): direct UPI payment with manual approval. NOT an approved decision.
-- Requested by the Project Authority on 19 Dec 2026 as a trial to be removed later. Everything is NEW (six tables, one sequence,
-- and functions named upi_trial_*). No existing table, column, function or policy is changed.
-- Removal: supabase/ops/remove_upi_trial.sql (never run automatically; ask first, it deletes the trial data).
--   * Switch: upi_trial_settings.enabled (default FALSE). While off, a student cannot start an order or submit a UTR.
--   * Money is stored in PAISE (integers). The amount always comes from upi_trial_prices, never from the browser.
--   * Course access is granted ONLY by upi_trial_approve (Super Administrator). It uses the normal enrolment records.
--   * Orders, invoices and the invoice counter have no direct table access for anyone; everything goes through the functions.
--   * Unpaid orders expire after 24 hours; this is checked when an order is read or used (no scheduled job).
--   * Invoice numbers INV/<financial year>/<4 digits> run per financial year (April to March, India time) and are given only on approval.
--   * A person who has paid is an existing STDP student: name and e-mail come from the profile, never from the browser.
--   * Note: if a programme ALSO has a normal programme fee, the existing enrolment trigger will draft a normal invoice when the
--     enrolment becomes active. Trial programmes should not have a normal fee.

create sequence private.upi_trial_order_seq;

-- ---- settings (one row; written only by the Super Administrator)
create table public.upi_trial_settings (
  id                  boolean primary key default true check (id),
  enabled             boolean not null default false,
  upi_id              text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z0-9]{2,64}$'),
  business_name       text check (business_name is null or char_length(btrim(business_name)) between 2 and 100),
  gstin               text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  supplier_address    text check (supplier_address is null or char_length(btrim(supplier_address)) between 5 and 400),
  supplier_state_code text check (supplier_state_code is null or supplier_state_code ~ '^[0-9]{2}$'),
  updated_at          timestamptz not null default now(),
  updated_by          uuid references auth.users (id) on delete set null
);
insert into public.upi_trial_settings default values;
create index upi_trial_settings_updated_by_idx on public.upi_trial_settings (updated_by);

-- ---- price list: the GST-inclusive total a student pays for a programme, in paise
create table public.upi_trial_prices (
  programme_id uuid primary key references public.programmes (id) on delete restrict,
  price_paise  integer not null check (price_paise between 100 and 100000000),
  active       boolean not null default true,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);
create index upi_trial_prices_updated_by_idx on public.upi_trial_prices (updated_by);

-- ---- orders
create table public.upi_trial_orders (
  id             uuid primary key default gen_random_uuid(),
  order_ref      text not null unique default ('UPI' || lpad(nextval('private.upi_trial_order_seq')::text, 6, '0')),
  student_id     uuid not null references public.profiles (id) on delete restrict,
  student_name   text not null,
  student_email  text,
  state_code     text not null check (state_code ~ '^[0-9]{2}$'),
  programme_id   uuid not null references public.programmes (id) on delete restrict,
  programme_name text not null,
  amount_paise   integer not null check (amount_paise >= 100),
  status         text not null default 'awaiting_payment'
                   check (status in ('awaiting_payment', 'pending_review', 'paid', 'rejected', 'expired')),
  utr            text unique check (utr is null or utr ~ '^[0-9]{12}$'),
  attempts       smallint not null default 0 check (attempts between 0 and 5),
  reject_reason  text check (reject_reason is null or char_length(reject_reason) <= 300),
  enrolment_id   uuid references public.enrolments (id) on delete restrict,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default (now() + interval '24 hours'),
  submitted_at   timestamptz,
  decided_at     timestamptz,
  decided_by     uuid references auth.users (id) on delete set null,
  check ((status in ('pending_review', 'paid')) <= (utr is not null))
);
create unique index upi_trial_orders_open_uidx on public.upi_trial_orders (student_id, programme_id)
  where status in ('awaiting_payment', 'pending_review');
create index upi_trial_orders_student_idx on public.upi_trial_orders (student_id, created_at desc);
create index upi_trial_orders_status_idx on public.upi_trial_orders (status, created_at);
create index upi_trial_orders_programme_idx on public.upi_trial_orders (programme_id);
create index upi_trial_orders_enrolment_idx on public.upi_trial_orders (enrolment_id);
create index upi_trial_orders_decided_by_idx on public.upi_trial_orders (decided_by);

-- ---- every UTR submission (kept so the 5-attempt limit survives failed attempts)
create table public.upi_trial_utr_attempts (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.upi_trial_orders (id) on delete restrict,
  utr_entered text not null check (char_length(utr_entered) <= 40),
  result     text not null check (result in ('accepted', 'bad_format', 'duplicate')),
  created_at timestamptz not null default now()
);
create index upi_trial_utr_attempts_order_idx on public.upi_trial_utr_attempts (order_id);

-- ---- invoice counter per financial year, and invoices (approved orders only)
create table public.upi_trial_invoice_counters (
  fy       text primary key check (fy ~ '^[0-9]{4}-[0-9]{2}$'),
  last_seq integer not null default 0 check (last_seq >= 0)
);

create table public.upi_trial_invoices (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null unique references public.upi_trial_orders (id) on delete restrict,
  invoice_number      text not null unique,
  fy                  text not null,
  seq                 integer not null check (seq >= 1),
  issued_at           timestamptz not null default now(),
  supplier_name       text not null,
  supplier_gstin      text not null,
  supplier_address    text not null,
  supplier_state_code text not null,
  buyer_name          text not null,
  buyer_email         text,
  buyer_state_code    text not null,
  description         text not null,
  sac                 text not null default '999293',
  total_paise         integer not null check (total_paise >= 100),
  taxable_paise       integer not null check (taxable_paise >= 0),
  cgst_paise          integer not null default 0 check (cgst_paise >= 0),
  sgst_paise          integer not null default 0 check (sgst_paise >= 0),
  igst_paise          integer not null default 0 check (igst_paise >= 0),
  check (total_paise = taxable_paise + cgst_paise + sgst_paise + igst_paise),
  check (igst_paise = 0 or (cgst_paise = 0 and sgst_paise = 0)),
  unique (fy, seq)
);

-- audit trail on the governed tables
create trigger upi_trial_settings_audit after insert or update or delete on public.upi_trial_settings for each row execute function private.audit_row_change();
create trigger upi_trial_prices_audit after insert or update or delete on public.upi_trial_prices for each row execute function private.audit_row_change();
create trigger upi_trial_orders_audit after insert or update or delete on public.upi_trial_orders for each row execute function private.audit_row_change();
create trigger upi_trial_invoices_audit after insert or update or delete on public.upi_trial_invoices for each row execute function private.audit_row_change();

alter table public.upi_trial_settings enable row level security;
alter table public.upi_trial_prices enable row level security;
alter table public.upi_trial_orders enable row level security;
alter table public.upi_trial_utr_attempts enable row level security;
alter table public.upi_trial_invoice_counters enable row level security;
alter table public.upi_trial_invoices enable row level security;
revoke all on public.upi_trial_settings, public.upi_trial_prices, public.upi_trial_orders, public.upi_trial_utr_attempts,
  public.upi_trial_invoice_counters, public.upi_trial_invoices from anon, authenticated;
-- the only direct reads: the Super Administrator sees the settings; everyone signed in sees the active price list
grant select on public.upi_trial_settings, public.upi_trial_prices to authenticated;
create policy upi_trial_settings_select on public.upi_trial_settings for select to authenticated
  using (coalesce(private.has_permission('platform.administer', null), false));
create policy upi_trial_prices_select on public.upi_trial_prices for select to authenticated using (active);

-- ---- helpers (private)
create or replace function private.upi_trial_state_ok(p_code text)
returns boolean language sql immutable set search_path = '' as $$
  select p_code = any (array['01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20','21',
    '22','23','24','26','27','29','30','31','32','33','34','35','36','37','38','97']);
$$;

-- India financial year label for a moment in time, e.g. 2026-27
create or replace function private.upi_trial_fy(p_at timestamptz)
returns text language sql immutable set search_path = '' as $$
  select y::text || '-' || lpad(((y + 1) % 100)::text, 2, '0')
    from (select extract(year from (p_at at time zone 'Asia/Kolkata'))::int
                 - case when extract(month from (p_at at time zone 'Asia/Kolkata')) < 4 then 1 else 0 end as y) s;
$$;

-- GST split of a GST-INCLUSIVE total, in paise. taxable = round(total x 100/118) half up; gst = total - taxable.
-- Same state: CGST and SGST (the odd paisa, if any, goes to SGST). Otherwise IGST.
create or replace function private.upi_trial_gst_split(p_total integer, p_same_state boolean)
returns table (taxable integer, cgst integer, sgst integer, igst integer)
language plpgsql immutable set search_path = '' as $$
declare v_taxable integer; v_gst integer;
begin
  v_taxable := ((200::bigint * p_total + 118) / 236)::integer;
  v_gst := p_total - v_taxable;
  if p_same_state then
    return query select v_taxable, v_gst / 2, v_gst - v_gst / 2, 0;
  else
    return query select v_taxable, 0, 0, v_gst;
  end if;
end;
$$;

-- stale unpaid orders become 'expired' (called wherever an order is read or used)
create or replace function private.upi_trial_expire_stale(p_student uuid default null)
returns void language sql security definer set search_path = '' as $$
  update public.upi_trial_orders set status = 'expired'
   where status = 'awaiting_payment' and expires_at <= now() and (p_student is null or student_id = p_student);
$$;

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
    'utr', o.utr, 'attempts', o.attempts, 'attempts_left', greatest(5 - o.attempts, 0), 'reject_reason', o.reject_reason,
    'created_at', o.created_at, 'expires_at', o.expires_at, 'submitted_at', o.submitted_at, 'decided_at', o.decided_at,
    'enrolment_id', o.enrolment_id, 'invoice_id', v_inv,
    'pay', case when p_with_pay and v_status = 'awaiting_payment'
                then jsonb_build_object('pa', v_set.upi_id, 'pn', v_set.business_name) else null end);
end;
$$;

-- ---- public functions
create or replace function public.upi_trial_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.upi_trial_settings), false);
$$;

create or replace function public.set_upi_trial_enabled(p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can switch the UPI trial' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  update public.upi_trial_settings set enabled = p_enabled, updated_at = now(), updated_by = auth.uid();
end;
$$;

create or replace function public.set_upi_trial_settings(p_upi_id text, p_business_name text, p_gstin text, p_address text, p_state_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can change the UPI trial settings' using errcode = '42501';
  end if;
  if not private.upi_trial_state_ok(p_state_code) then raise exception 'Choose a valid state' using errcode = '22023'; end if;
  if p_gstin is not null and left(p_gstin, 2) <> p_state_code and p_state_code <> '97' then
    raise exception 'The first two digits of the GSTIN must match the state' using errcode = '22023';
  end if;
  update public.upi_trial_settings
     set upi_id = nullif(btrim(p_upi_id), ''), business_name = nullif(btrim(p_business_name), ''), gstin = nullif(upper(btrim(p_gstin)), ''),
         supplier_address = nullif(btrim(p_address), ''), supplier_state_code = p_state_code, updated_at = now(), updated_by = auth.uid();
exception when check_violation then
  raise exception 'Check the UPI ID, business name, GSTIN and address' using errcode = '22023';
end;
$$;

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
end;
$$;

-- a signed-in student starts (or re-opens) an order. Name, e-mail and price come from the server.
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
  if v_set.upi_id is null or v_set.business_name is null then
    raise exception 'UPI payment is not set up yet' using errcode = '55000';
  end if;
  select * into v_prog from public.programmes where id = p_programme;
  select * into v_price from public.upi_trial_prices where programme_id = p_programme and active;
  if v_prog.id is null or v_prog.status <> 'published' or v_price.programme_id is null then
    raise exception 'This programme cannot be bought online' using errcode = '23514';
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

create or replace function public.upi_trial_get_order(p_order uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.upi_trial_orders;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into v_row from public.upi_trial_orders where id = p_order;
  if v_row.id is null or (v_row.student_id <> auth.uid() and not coalesce(private.has_permission('platform.administer', null), false)) then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  return private.upi_trial_order_json(v_row, v_row.student_id = auth.uid());
end;
$$;

create or replace function public.upi_trial_my_orders()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(private.upi_trial_order_json(o, false) order by o.created_at desc)
                     from public.upi_trial_orders o where o.student_id = auth.uid()), '[]'::jsonb);
end;
$$;

-- the student enters the 12-digit UTR. Expected failures are RETURNED (not raised) so the attempt is still counted.
create or replace function public.upi_trial_submit_utr(p_order uuid, p_utr text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.upi_trial_orders; v_utr text := btrim(coalesce(p_utr, '')); v_result text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.upi_trial_enabled() then raise exception 'UPI payment is not switched on' using errcode = '55000'; end if;
  select * into v_o from public.upi_trial_orders where id = p_order and student_id = auth.uid() for update;
  if v_o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if v_o.status = 'awaiting_payment' and v_o.expires_at <= now() then
    update public.upi_trial_orders set status = 'expired' where id = v_o.id;
    return jsonb_build_object('ok', false, 'reason', 'expired', 'attempts_left', 0);
  end if;
  if v_o.status <> 'awaiting_payment' then
    return jsonb_build_object('ok', false, 'reason', 'not_awaiting', 'attempts_left', greatest(5 - v_o.attempts, 0));
  end if;
  if v_o.attempts >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts', 'attempts_left', 0);
  end if;
  update public.upi_trial_orders set attempts = attempts + 1 where id = v_o.id returning * into v_o;
  if v_utr !~ '^[0-9]{12}$' then
    v_result := 'bad_format';
  elsif exists (select 1 from public.upi_trial_orders where utr = v_utr and id <> v_o.id) then
    v_result := 'duplicate';
  else
    begin
      update public.upi_trial_orders set utr = v_utr, status = 'pending_review', submitted_at = now() where id = v_o.id;
      v_result := 'accepted';
    exception when unique_violation then
      v_result := 'duplicate';
    end;
  end if;
  insert into public.upi_trial_utr_attempts (order_id, utr_entered, result) values (v_o.id, left(v_utr, 40), v_result);
  if v_result = 'accepted' then
    return jsonb_build_object('ok', true, 'attempts_left', greatest(5 - v_o.attempts, 0));
  end if;
  return jsonb_build_object('ok', false, 'reason', v_result, 'attempts_left', greatest(5 - v_o.attempts, 0));
end;
$$;

-- ---- Super Administrator: list, approve, reject
create or replace function public.upi_trial_admin_orders(p_status text default 'pending_review')
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can review UPI orders' using errcode = '42501';
  end if;
  perform private.upi_trial_expire_stale(null);
  return coalesce((select jsonb_agg(private.upi_trial_order_json(o, false) order by o.created_at desc)
                     from (select * from public.upi_trial_orders
                            where p_status is null or status = p_status order by created_at desc limit 300) o), '[]'::jsonb);
end;
$$;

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
  select * into v_split from private.upi_trial_gst_split(v_o.amount_paise, v_o.state_code = v_set.supplier_state_code);
  insert into public.upi_trial_invoices (order_id, invoice_number, fy, seq, supplier_name, supplier_gstin, supplier_address, supplier_state_code,
                                         buyer_name, buyer_email, buyer_state_code, description, total_paise, taxable_paise, cgst_paise, sgst_paise, igst_paise)
  values (v_o.id, 'INV/' || v_fy || '/' || lpad(v_seq::text, 4, '0'), v_fy, v_seq, v_set.business_name, v_set.gstin, v_set.supplier_address, v_set.supplier_state_code,
          v_o.student_name, v_o.student_email, v_o.state_code, left('Programme fee: ' || v_o.programme_name, 300), v_o.amount_paise,
          v_split.taxable, v_split.cgst, v_split.sgst, v_split.igst) returning * into v_inv;
  update public.upi_trial_orders set status = 'paid', decided_at = now(), decided_by = auth.uid(), enrolment_id = v_e.id where id = v_o.id returning * into v_o;
  perform private.notify(v_o.student_id, 'upi_trial.approved', 'Payment approved: ' || v_o.programme_name, null, '/participant/upi-orders/' || v_o.id);
  return private.upi_trial_order_json(v_o, false);
end;
$$;

create or replace function public.upi_trial_reject(p_order uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.upi_trial_orders; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can reject a UPI order' using errcode = '42501';
  end if;
  if char_length(v_reason) not between 5 and 300 then raise exception 'Give a reason of 5 to 300 characters' using errcode = '22023'; end if;
  select * into v_o from public.upi_trial_orders where id = p_order for update;
  if v_o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if v_o.status <> 'pending_review' then raise exception 'Only an order under review can be rejected' using errcode = '23514'; end if;
  -- the UTR stays reserved on the rejected order so it cannot be used again on another order
  update public.upi_trial_orders set status = 'rejected', reject_reason = v_reason, decided_at = now(), decided_by = auth.uid()
   where id = v_o.id returning * into v_o;
  perform private.notify(v_o.student_id, 'upi_trial.rejected', 'Payment not accepted: ' || v_o.programme_name, v_reason, '/participant/upi-orders/' || v_o.id);
  return private.upi_trial_order_json(v_o, false);
end;
$$;

-- invoice of a PAID order: the student it belongs to, or the Super Administrator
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
    'sgst_paise', v_i.sgst_paise, 'igst_paise', v_i.igst_paise);
end;
$$;

-- who may call what
revoke execute on function public.upi_trial_enabled(), public.set_upi_trial_enabled(boolean),
  public.set_upi_trial_settings(text, text, text, text, text), public.set_upi_trial_price(uuid, integer, boolean),
  public.upi_trial_create_order(uuid, text), public.upi_trial_get_order(uuid), public.upi_trial_my_orders(),
  public.upi_trial_submit_utr(uuid, text), public.upi_trial_admin_orders(text), public.upi_trial_approve(uuid),
  public.upi_trial_reject(uuid, text), public.upi_trial_get_invoice(uuid) from public, anon;
grant execute on function public.upi_trial_enabled(), public.set_upi_trial_enabled(boolean),
  public.set_upi_trial_settings(text, text, text, text, text), public.set_upi_trial_price(uuid, integer, boolean),
  public.upi_trial_create_order(uuid, text), public.upi_trial_get_order(uuid), public.upi_trial_my_orders(),
  public.upi_trial_submit_utr(uuid, text), public.upi_trial_admin_orders(text), public.upi_trial_approve(uuid),
  public.upi_trial_reject(uuid, text), public.upi_trial_get_invoice(uuid) to authenticated;
revoke execute on function private.upi_trial_state_ok(text), private.upi_trial_fy(timestamptz), private.upi_trial_gst_split(integer, boolean),
  private.upi_trial_expire_stale(uuid), private.upi_trial_order_json(public.upi_trial_orders, boolean) from public, anon, authenticated;
