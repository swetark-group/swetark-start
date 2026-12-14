-- Phase 31 (M13) — proposed designs PD-13.1 to PD-13.5, built on the Project Authority's instruction of 14 Dec 2026 ("make all
-- features; prices will be entered by me at a later stage"; credit notes and refunds approved by Super Administrator only).
-- NOT approved numbered decisions. NO payment gateway. NO prices, tax rates or fees are created here: every figure is typed in
-- by an administrator. Not built: subscriptions and revenue recognition (they need accounting policy).
--   PD-13.1 fee per programme (price list); an invoice can be drafted from an enrolment using that fee
--   PD-13.2 tax rates typed in by an administrator; applied at issue (tax = subtotal x rate, rounded to 2 places)
--   PD-13.3 quotations (draft, sent, accepted, declined, converted to a draft invoice)
--   PD-13.4 credit notes (reduce what is owed on an issued invoice) approved by a Super Administrator, never the requester
--   PD-13.5 refund records (money paid back manually) approved by a Super Administrator, never the requester
alter type public.invoice_status add value if not exists 'credited';

insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('commercial.credit.approve', 'M13', 'Approve credit notes and refunds', 'Approve or reject credit notes and refunds requested by someone else.', true);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values ('super_admin', 'commercial.credit.approve')) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create sequence private.quotation_seq;
create sequence private.credit_note_seq;

create table public.programme_fees (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  programme_id    uuid not null references public.programmes (id) on delete restrict,
  currency        text not null check (currency ~ '^[A-Z]{3}$'),
  amount          numeric(14, 2) not null check (amount >= 0),
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null
);
create unique index programme_fees_uk on public.programme_fees (organisation_id, programme_id, currency) where status = 'active';
create index programme_fees_programme_idx on public.programme_fees (programme_id);
create index programme_fees_org_idx on public.programme_fees (organisation_id);
create index programme_fees_created_by_idx on public.programme_fees (created_by);

create table public.tax_rates (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  name            text not null check (char_length(btrim(name)) between 1 and 60),
  percent         numeric(5, 2) not null check (percent >= 0 and percent <= 100),
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null
);
create unique index tax_rates_uk on public.tax_rates (organisation_id, lower(name)) where status = 'active';
create index tax_rates_org_idx on public.tax_rates (organisation_id);
create index tax_rates_created_by_idx on public.tax_rates (created_by);

alter table public.invoices
  add column tax_rate_id uuid references public.tax_rates (id) on delete restrict,
  add column tax_name text,
  add column tax_percent numeric(5, 2),
  add column subtotal numeric(14, 2),
  add column tax_amount numeric(14, 2);
create index invoices_tax_rate_idx on public.invoices (tax_rate_id);

create table public.quotations (
  id              uuid primary key default gen_random_uuid(),
  quotation_number text unique,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  currency        text not null check (currency ~ '^[A-Z]{3}$'),
  tax_rate_id     uuid references public.tax_rates (id) on delete restrict,
  valid_until     date,
  status          text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'converted')),
  invoice_id      uuid references public.invoices (id) on delete restrict,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  sent_at         timestamptz,
  decided_at      timestamptz
);
create index quotations_org_idx on public.quotations (organisation_id, status);
create index quotations_participant_idx on public.quotations (participant_id);
create index quotations_tax_rate_idx on public.quotations (tax_rate_id);
create index quotations_invoice_idx on public.quotations (invoice_id);
create index quotations_created_by_idx on public.quotations (created_by);
create table public.quotation_lines (
  id           uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations (id) on delete restrict,
  description  text not null check (char_length(btrim(description)) between 1 and 300),
  quantity     numeric(10, 2) not null check (quantity > 0),
  unit_amount  numeric(14, 2) not null check (unit_amount >= 0)
);
create index quotation_lines_quotation_idx on public.quotation_lines (quotation_id);

create table public.credit_notes (
  id              uuid primary key default gen_random_uuid(),
  credit_number   text unique,
  invoice_id      uuid not null references public.invoices (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  amount          numeric(14, 2) not null check (amount > 0),
  reason          text not null check (char_length(btrim(reason)) >= 5),
  status          text not null default 'requested' check (status in ('requested', 'approved', 'rejected')),
  requested_by    uuid not null references auth.users (id) on delete restrict,
  requested_at    timestamptz not null default now(),
  decided_by      uuid references auth.users (id) on delete restrict,
  decided_at      timestamptz,
  decision_note   text
);
create index credit_notes_invoice_idx on public.credit_notes (invoice_id);
create index credit_notes_org_idx on public.credit_notes (organisation_id, status);
create index credit_notes_requested_by_idx on public.credit_notes (requested_by);
create index credit_notes_decided_by_idx on public.credit_notes (decided_by);

create table public.refunds (
  id              uuid primary key default gen_random_uuid(),
  payment_id      uuid not null references public.payments (id) on delete restrict,
  invoice_id      uuid not null references public.invoices (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  amount          numeric(14, 2) not null check (amount > 0),
  method          public.payment_method not null,
  reference       text check (reference is null or char_length(reference) <= 100),
  reason          text not null check (char_length(btrim(reason)) >= 5),
  status          text not null default 'requested' check (status in ('requested', 'approved', 'rejected')),
  requested_by    uuid not null references auth.users (id) on delete restrict,
  requested_at    timestamptz not null default now(),
  decided_by      uuid references auth.users (id) on delete restrict,
  decided_at      timestamptz,
  decision_note   text
);
create index refunds_payment_idx on public.refunds (payment_id);
create index refunds_invoice_idx on public.refunds (invoice_id);
create index refunds_org_idx on public.refunds (organisation_id, status);
create index refunds_requested_by_idx on public.refunds (requested_by);
create index refunds_decided_by_idx on public.refunds (decided_by);

do $$
declare t text;
begin
  foreach t in array array['programme_fees', 'tax_rates', 'quotations', 'quotation_lines', 'credit_notes', 'refunds'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t || '_audit', t);
  end loop;
end $$;
create policy programme_fees_select on public.programme_fees for select to authenticated using (private.has_permission('commercial.read', organisation_id));
create policy tax_rates_select on public.tax_rates for select to authenticated using (private.has_permission('commercial.read', organisation_id));
create policy quotations_select on public.quotations for select to authenticated
  using ((participant_id = (select auth.uid()) and status <> 'draft' and private.current_account_active())
         or private.has_permission('commercial.read', organisation_id));
create policy quotation_lines_select on public.quotation_lines for select to authenticated
  using (exists (select 1 from public.quotations q where q.id = quotation_id));
create policy credit_notes_select on public.credit_notes for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id));
create policy refunds_select on public.refunds for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id));

-- ---------------------------------------------------------------- balances
create or replace function private.invoice_outstanding(p_invoice uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(i.total_amount, 0)
       - coalesce((select sum(c.amount) from public.credit_notes c where c.invoice_id = i.id and c.status = 'approved'), 0)
       - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.reversed_at is null), 0)
       + coalesce((select sum(r.amount) from public.refunds r where r.invoice_id = i.id and r.status = 'approved'), 0)
  from public.invoices i where i.id = p_invoice;
$$;
revoke execute on function private.invoice_outstanding(uuid) from public, anon, authenticated;

create or replace function private.refresh_invoice_status(p_invoice uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_total numeric; v_credit numeric; v_net numeric;
begin
  select total_amount into v_total from public.invoices where id = p_invoice and status in ('issued', 'part_paid', 'paid', 'credited');
  if v_total is null then return; end if;
  select coalesce(sum(amount), 0) into v_credit from public.credit_notes where invoice_id = p_invoice and status = 'approved';
  select coalesce((select sum(amount) from public.payments where invoice_id = p_invoice and reversed_at is null), 0)
       - coalesce((select sum(amount) from public.refunds where invoice_id = p_invoice and status = 'approved'), 0) into v_net;
  update public.invoices set status = case
      when v_total > 0 and v_credit >= v_total then 'credited'::public.invoice_status
      when v_total > 0 and v_net + v_credit >= v_total then 'paid'::public.invoice_status
      when v_net > 0 then 'part_paid'::public.invoice_status
      else 'issued'::public.invoice_status end
   where id = p_invoice;
end;
$$;
revoke execute on function private.refresh_invoice_status(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- fees and tax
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
  return v_id;
end;
$$;

create or replace function public.retire_programme_fee(p_fee_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.programme_fees where id = p_fee_id;
  if v_org is null or not private.has_permission('commercial.manage', v_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  update public.programme_fees set status = 'inactive' where id = p_fee_id;
end;
$$;

create or replace function public.set_tax_rate(p_org uuid, p_name text, p_percent numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.has_permission('commercial.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) = 0 or p_percent is null or p_percent < 0 or p_percent > 100 then
    raise exception 'Enter a name and a percentage from 0 to 100' using errcode = '22023';
  end if;
  update public.tax_rates set status = 'inactive' where organisation_id = p_org and lower(name) = lower(btrim(p_name)) and status = 'active';
  insert into public.tax_rates (organisation_id, name, percent, created_by) values (p_org, btrim(p_name), round(p_percent, 2), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_tax_rate(p_rate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.tax_rates where id = p_rate_id;
  if v_org is null or not private.has_permission('commercial.manage', v_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  update public.tax_rates set status = 'inactive' where id = p_rate_id;
end;
$$;

create or replace function public.set_invoice_tax(p_invoice_id uuid, p_rate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_i.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_i.status <> 'draft' then raise exception 'Tax can only be changed on a draft' using errcode = '23514'; end if;
  if p_rate_id is not null and not exists (select 1 from public.tax_rates t where t.id = p_rate_id and t.organisation_id = v_i.organisation_id and t.status = 'active') then
    raise exception 'That tax rate is not available for this organisation' using errcode = '23514';
  end if;
  update public.invoices set tax_rate_id = p_rate_id where id = p_invoice_id;
end;
$$;

create or replace function public.create_invoice_from_enrolment(p_enrolment_id uuid, p_due_on date, p_tax_rate_id uuid)
returns public.invoices language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee public.programme_fees; v_pname text; v_row public.invoices;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_e.organisation_id) then raise exception 'Not authorised to draft invoices' using errcode = '42501'; end if;
  select * into v_fee from public.programme_fees where organisation_id = v_e.organisation_id and programme_id = v_e.programme_id and status = 'active'
   order by created_at desc limit 1;
  if v_fee.id is null then raise exception 'No fee has been set for this programme yet' using errcode = '23514'; end if;
  if p_tax_rate_id is not null and not exists (select 1 from public.tax_rates t where t.id = p_tax_rate_id and t.organisation_id = v_e.organisation_id and t.status = 'active') then
    raise exception 'That tax rate is not available for this organisation' using errcode = '23514';
  end if;
  select name into v_pname from public.programmes where id = v_e.programme_id;
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, due_on, tax_rate_id, created_by)
  values (v_e.organisation_id, v_e.participant_id, v_e.id, v_fee.currency, p_due_on, p_tax_rate_id, auth.uid()) returning * into v_row;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount) values (v_row.id, left('Programme fee: ' || v_pname, 300), 1, v_fee.amount);
  return v_row;
end;
$$;

-- issue now adds tax: total = subtotal + round(subtotal x rate / 100, 2)
create or replace function public.issue_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_sub numeric; v_tax numeric := 0; v_name text; v_pct numeric;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_i.organisation_id) then
    raise exception 'Not authorised to issue invoices' using errcode = '42501';
  end if;
  if v_i.participant_id = auth.uid() then
    raise exception 'You cannot issue an invoice addressed to yourself' using errcode = '42501';
  end if;
  if v_i.status <> 'draft' then raise exception 'Only a draft can be issued' using errcode = '23514'; end if;
  select coalesce(sum(quantity * unit_amount), 0) into v_sub from public.invoice_lines where invoice_id = p_invoice_id;
  v_sub := round(v_sub, 2);
  if v_i.tax_rate_id is not null then
    select name, percent into v_name, v_pct from public.tax_rates where id = v_i.tax_rate_id;
    v_tax := round(v_sub * v_pct / 100, 2);
  end if;
  update public.invoices
     set status = 'issued', subtotal = v_sub, tax_name = v_name, tax_percent = v_pct, tax_amount = v_tax, total_amount = v_sub + v_tax,
         issued_by = auth.uid(), issued_at = now(),
         invoice_number = 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.invoice_seq')::text, 6, '0')
   where id = p_invoice_id returning * into v_i;
  if v_i.participant_id is not null then
    perform private.notify(v_i.participant_id, 'invoice.issued', 'Invoice ' || v_i.invoice_number || ' issued', null, '/participant/invoices');
  end if;
  return v_i;
end;
$$;

create or replace function public.void_invoice(p_invoice_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_i.organisation_id) then
    raise exception 'Not authorised to void invoices' using errcode = '42501';
  end if;
  if v_i.status in ('void', 'paid', 'part_paid', 'credited') then
    raise exception 'A % invoice cannot be voided; reverse its payments first', v_i.status using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments where invoice_id = p_invoice_id and reversed_at is null)
     or exists (select 1 from public.credit_notes where invoice_id = p_invoice_id and status = 'approved') then
    raise exception 'Reverse the payments and credit notes first' using errcode = '23514';
  end if;
  update public.invoices set status = 'void', void_reason = btrim(p_reason), voided_by = auth.uid(), voided_at = now() where id = p_invoice_id;
end;
$$;

create or replace function public.reverse_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.payments;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('payments.record', v_p.organisation_id) then
    raise exception 'Not authorised to reverse payments' using errcode = '42501';
  end if;
  if v_p.reversed_at is not null then raise exception 'Already reversed' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.refunds where payment_id = p_payment_id and status in ('requested', 'approved')) then
    raise exception 'This payment has a refund; decide or settle the refund first' using errcode = '23514';
  end if;
  update public.payments set reversed_at = now(), reversed_by = auth.uid(), reverse_reason = btrim(p_reason) where id = p_payment_id;
  perform private.refresh_invoice_status(v_p.invoice_id);
end;
$$;

-- ---------------------------------------------------------------- quotations
create or replace function public.create_quotation(p_org uuid, p_participant uuid, p_currency text, p_valid_until date, p_tax_rate uuid, p_lines jsonb)
returns public.quotations language plpgsql security definer set search_path = '' as $$
declare v_q public.quotations; v_line jsonb;
begin
  if not private.has_permission('commercial.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'A quotation needs at least one line' using errcode = '22023'; end if;
  if not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant and m.organisation_id = p_org and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  if p_tax_rate is not null and not exists (select 1 from public.tax_rates t where t.id = p_tax_rate and t.organisation_id = p_org and t.status = 'active') then
    raise exception 'That tax rate is not available for this organisation' using errcode = '23514';
  end if;
  insert into public.quotations (organisation_id, participant_id, currency, tax_rate_id, valid_until, created_by)
  values (p_org, p_participant, upper(btrim(p_currency)), p_tax_rate, p_valid_until, auth.uid()) returning * into v_q;
  for v_line in select * from jsonb_array_elements(p_lines) loop
    insert into public.quotation_lines (quotation_id, description, quantity, unit_amount)
    values (v_q.id, v_line ->> 'description', coalesce((v_line ->> 'quantity')::numeric, 1), (v_line ->> 'unit_amount')::numeric);
  end loop;
  return v_q;
end;
$$;

create or replace function public.send_quotation(p_quotation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_q public.quotations;
begin
  select * into v_q from public.quotations where id = p_quotation_id for update;
  if v_q.id is null then raise exception 'Quotation not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_q.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_q.status <> 'draft' then raise exception 'Only a draft can be sent' using errcode = '23514'; end if;
  update public.quotations set status = 'sent', sent_at = now(),
         quotation_number = 'QUO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.quotation_seq')::text, 6, '0')
   where id = p_quotation_id returning * into v_q;
  perform private.notify(v_q.participant_id, 'quotation.sent', 'Quotation ' || v_q.quotation_number || ' for you', null, '/participant/invoices');
end;
$$;

create or replace function public.decide_quotation(p_quotation_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_q public.quotations;
begin
  select * into v_q from public.quotations where id = p_quotation_id and participant_id = auth.uid() for update;
  if v_q.id is null then raise exception 'Quotation not found' using errcode = 'P0002'; end if;
  if v_q.status <> 'sent' then raise exception 'This quotation can no longer be answered' using errcode = '23514'; end if;
  if v_q.valid_until is not null and v_q.valid_until < current_date then raise exception 'This quotation has expired' using errcode = '23514'; end if;
  update public.quotations set status = case when p_accept then 'accepted' else 'declined' end, decided_at = now() where id = p_quotation_id;
  perform private.notify_org_managers(v_q.organisation_id, 'commercial.manage', 'quotation.decided',
    'Quotation ' || v_q.quotation_number || (case when p_accept then ' accepted' else ' declined' end), '/finance/quotations');
end;
$$;

create or replace function public.convert_quotation(p_quotation_id uuid, p_due_on date)
returns public.invoices language plpgsql security definer set search_path = '' as $$
declare v_q public.quotations; v_inv public.invoices;
begin
  select * into v_q from public.quotations where id = p_quotation_id for update;
  if v_q.id is null then raise exception 'Quotation not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_q.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_q.status <> 'accepted' then raise exception 'Only an accepted quotation can become an invoice' using errcode = '23514'; end if;
  insert into public.invoices (organisation_id, participant_id, currency, due_on, tax_rate_id, created_by)
  values (v_q.organisation_id, v_q.participant_id, v_q.currency, p_due_on, v_q.tax_rate_id, auth.uid()) returning * into v_inv;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
  select v_inv.id, l.description, l.quantity, l.unit_amount from public.quotation_lines l where l.quotation_id = p_quotation_id;
  update public.quotations set status = 'converted', invoice_id = v_inv.id where id = p_quotation_id;
  return v_inv;
end;
$$;

-- ---------------------------------------------------------------- credit notes and refunds
create or replace function public.request_credit_note(p_invoice_id uuid, p_amount numeric, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_id uuid;
begin
  select * into v_i from public.invoices where id = p_invoice_id;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_i.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_i.status not in ('issued', 'part_paid') then raise exception 'A credit note needs an issued invoice that is not fully paid' using errcode = '23514'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > private.invoice_outstanding(p_invoice_id) then
    raise exception 'The credit must be above zero and no more than what is outstanding (%)', private.invoice_outstanding(p_invoice_id) using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'A reason of at least 5 characters is required' using errcode = '22023'; end if;
  insert into public.credit_notes (invoice_id, organisation_id, amount, reason, requested_by)
  values (p_invoice_id, v_i.organisation_id, round(p_amount, 2), btrim(p_reason), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.decide_credit_note(p_credit_id uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.credit_notes; v_i public.invoices;
begin
  select * into v_c from public.credit_notes where id = p_credit_id for update;
  if v_c.id is null then raise exception 'Credit note not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.credit.approve', v_c.organisation_id) then raise exception 'Only a Super Administrator can decide credit notes' using errcode = '42501'; end if;
  if v_c.requested_by = auth.uid() then raise exception 'You cannot decide your own request' using errcode = '42501'; end if;
  if v_c.status <> 'requested' then raise exception 'Already decided' using errcode = '23514'; end if;
  select * into v_i from public.invoices where id = v_c.invoice_id for update;
  if p_approve and v_c.amount > private.invoice_outstanding(v_c.invoice_id) then
    raise exception 'The invoice no longer has that much outstanding' using errcode = '23514';
  end if;
  update public.credit_notes set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(),
         decision_note = nullif(btrim(p_note), ''),
         credit_number = case when p_approve then 'CN-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.credit_note_seq')::text, 6, '0') else null end
   where id = p_credit_id;
  perform private.refresh_invoice_status(v_c.invoice_id);
end;
$$;

create or replace function public.request_refund(p_payment_id uuid, p_amount numeric, p_method public.payment_method, p_reference text, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_p public.payments; v_id uuid; v_taken numeric;
begin
  select * into v_p from public.payments where id = p_payment_id;
  if v_p.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('payments.record', v_p.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_p.reversed_at is not null then raise exception 'A reversed payment cannot be refunded' using errcode = '23514'; end if;
  select coalesce(sum(amount), 0) into v_taken from public.refunds where payment_id = p_payment_id and status in ('requested', 'approved');
  if p_amount is null or p_amount <= 0 or p_amount > v_p.amount - v_taken then
    raise exception 'The refund must be above zero and no more than what is left of the payment (%)', v_p.amount - v_taken using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'A reason of at least 5 characters is required' using errcode = '22023'; end if;
  insert into public.refunds (payment_id, invoice_id, organisation_id, amount, method, reference, reason, requested_by)
  values (p_payment_id, v_p.invoice_id, v_p.organisation_id, round(p_amount, 2), p_method, nullif(btrim(p_reference), ''), btrim(p_reason), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.decide_refund(p_refund_id uuid, p_approve boolean, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.refunds; v_p public.payments;
begin
  select * into v_r from public.refunds where id = p_refund_id for update;
  if v_r.id is null then raise exception 'Refund not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.credit.approve', v_r.organisation_id) then raise exception 'Only a Super Administrator can decide refunds' using errcode = '42501'; end if;
  if v_r.requested_by = auth.uid() then raise exception 'You cannot decide your own request' using errcode = '42501'; end if;
  if v_r.status <> 'requested' then raise exception 'Already decided' using errcode = '23514'; end if;
  select * into v_p from public.payments where id = v_r.payment_id for update;
  if p_approve and v_p.reversed_at is not null then raise exception 'The payment has been reversed' using errcode = '23514'; end if;
  update public.refunds set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(p_note), '')
   where id = p_refund_id;
  perform private.refresh_invoice_status(v_r.invoice_id);
end;
$$;

-- receivables now net of credit notes and refunds
drop function public.receivables_summary();
create or replace function public.receivables_summary()
returns table (currency text, invoices_issued integer, invoiced numeric, received numeric, outstanding numeric, overdue numeric, unreconciled_payments integer)
language sql stable security definer set search_path = '' as $$
  with inv as (
    select i.id, i.currency, i.due_on,
           coalesce(i.total_amount, 0) - coalesce((select sum(c.amount) from public.credit_notes c where c.invoice_id = i.id and c.status = 'approved'), 0) as net_total,
           coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.reversed_at is null), 0)
             - coalesce((select sum(r.amount) from public.refunds r where r.invoice_id = i.id and r.status = 'approved'), 0) as paid
    from public.invoices i
    where i.status in ('issued', 'part_paid', 'paid') and private.has_permission('commercial.read', i.organisation_id)
  )
  select inv.currency, count(*)::integer, sum(inv.net_total), sum(inv.paid), sum(inv.net_total - inv.paid),
         coalesce(sum(inv.net_total - inv.paid) filter (where inv.due_on < current_date and inv.net_total > inv.paid), 0),
         (select count(*)::integer from public.payments p join public.invoices i2 on i2.id = p.invoice_id
           where i2.currency = inv.currency and p.reversed_at is null and p.reconciled_at is null and private.has_permission('commercial.read', p.organisation_id))
  from inv group by inv.currency order by inv.currency;
$$;

-- management overview: outstanding now nets credit notes and refunds
create or replace function public.management_overview()
returns table (section text, metric text, value numeric, unit text)
language plpgsql stable security definer set search_path = '' as $$
declare v_orgs uuid[]; v_fin uuid[];
begin
  select coalesce(array_agg(o.id), '{}') into v_orgs from public.organisations o where private.has_permission('management.read', o.id);
  if cardinality(v_orgs) = 0 then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select coalesce(array_agg(x), '{}') into v_fin from unnest(v_orgs) x where private.has_permission('commercial.read', x);

  return query
  select 'People'::text, 'Active members', count(*)::numeric, 'people' from public.organisation_memberships m where m.status = 'active' and m.organisation_id = any(v_orgs)
  union all select 'People', 'Active faculty', count(*)::numeric, 'people' from public.faculty_profiles f where f.status = 'active' and f.organisation_id = any(v_orgs)
  union all select 'Learning', 'Enrolment requests waiting', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'requested' and e.organisation_id = any(v_orgs)
  union all select 'Learning', 'Active enrolments', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'active' and e.organisation_id = any(v_orgs)
  union all select 'Learning', 'Completed enrolments', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'completed' and e.organisation_id = any(v_orgs)
  union all select 'Assessment', 'Current results recorded', count(*)::numeric, 'results' from public.assessment_results r where r.is_current and r.organisation_id = any(v_orgs)
  union all select 'Assessment', 'Current results passed', count(*)::numeric, 'results' from public.assessment_results r where r.is_current and r.outcome = 'pass' and r.organisation_id = any(v_orgs)
  union all select 'Certification', 'Valid certificates', count(*)::numeric, 'certificates' from public.certificates c
     where c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date) and c.organisation_id = any(v_orgs)
  union all select 'Certification', 'Revoked certificates', count(*)::numeric, 'certificates' from public.certificates c where c.status = 'revoked' and c.organisation_id = any(v_orgs)
  union all select 'Passport', 'Skills claimed (current)', count(*)::numeric, 'skills' from public.passport_skills s where s.status = 'current' and s.organisation_id = any(v_orgs)
  union all select 'Passport', 'Skills externally verified or certified', count(*)::numeric, 'skills' from public.passport_skills_classified s
     where s.status = 'current' and s.provenance <> 'self_declared' and s.organisation_id = any(v_orgs)
  union all select 'Passport', 'Availability not recently reconfirmed', count(*)::numeric, 'people' from public.participant_availability_status a
     where a.is_stale and a.status <> 'unavailable' and a.organisation_id = any(v_orgs)
  union all select 'Employment', 'Open opportunities', count(*)::numeric, 'opportunities' from public.opportunities o where o.status = 'open' and o.organisation_id = any(v_orgs)
  union all select 'Employment', 'Applications', count(*)::numeric, 'applications' from public.applications a where a.organisation_id = any(v_orgs)
  union all select 'Employment', 'Placements', count(*)::numeric, 'applications' from public.applications a where a.status = 'placed' and a.organisation_id = any(v_orgs)
  union all select 'Finance (' || i.currency || ')', 'Outstanding', coalesce(sum(private.invoice_outstanding(i.id)), 0), i.currency
     from public.invoices i where i.status in ('issued', 'part_paid') and i.organisation_id = any(v_fin) group by i.currency
  union all select 'Finance (' || i.currency || ')', 'Overdue invoices', count(*)::numeric, 'invoices'
     from public.invoices i where i.status in ('issued', 'part_paid') and i.due_on < current_date and i.organisation_id = any(v_fin) group by i.currency;
end;
$$;
do $$
declare f text;
begin
  foreach f in array array['public.set_programme_fee(uuid, uuid, text, numeric)', 'public.retire_programme_fee(uuid)', 'public.set_tax_rate(uuid, text, numeric)',
    'public.retire_tax_rate(uuid)', 'public.set_invoice_tax(uuid, uuid)', 'public.create_invoice_from_enrolment(uuid, date, uuid)', 'public.issue_invoice(uuid)',
    'public.void_invoice(uuid, text)', 'public.reverse_payment(uuid, text)', 'public.create_quotation(uuid, uuid, text, date, uuid, jsonb)',
    'public.send_quotation(uuid)', 'public.decide_quotation(uuid, boolean)', 'public.convert_quotation(uuid, date)',
    'public.request_credit_note(uuid, numeric, text)', 'public.decide_credit_note(uuid, boolean, text)',
    'public.request_refund(uuid, numeric, public.payment_method, text, text)', 'public.decide_refund(uuid, boolean, text)',
    'public.receivables_summary()', 'public.management_overview()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
