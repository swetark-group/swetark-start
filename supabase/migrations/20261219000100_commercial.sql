-- =============================================================================
-- STDP Migration 0019 — Commercial and revenue management (M13), Phase 10
-- PROPOSED DESIGN PD-13.x (Project Authority instruction of 12 Dec 2026). NO payment gateway, NO tax engine.
--   PD-13.1 invoices are drafted, then issued (number + total fixed); issued invoices are never edited
--   PD-13.2 payments are RECORDED by hand (bank transfer, cash, cheque, other); no card/gateway integration
--   PD-13.3 a payment cannot exceed what is outstanding; reversal needs a reason and keeps the row
--   PD-13.4 reconciliation is done by a different person from the one who recorded the payment
--   PD-13.5 a void needs a reason and is only possible while no payment stands
--   PD-13.6 amounts stay in their own currency; nothing is converted or estimated
--   Not built: refunds, credit notes, tax, subscriptions/pricing, revenue recognition, gateway.
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('commercial.read',     'M13', 'View invoices and payments', 'View invoices, payments and receivables for the organisation.', false),
  ('commercial.manage',   'M13', 'Manage invoices',            'Draft, issue and void invoices.', false),
  ('payments.record',     'M13', 'Record payments',            'Record and reverse manual payments against invoices.', false),
  ('payments.reconcile',  'M13', 'Reconcile payments',         'Confirm that a recorded payment was received (never your own entry).', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','commercial.read'), ('group_admin','commercial.read'), ('commercial_admin','commercial.read'), ('finance_officer','commercial.read'),
  ('auditor','commercial.read'), ('organisation_admin','commercial.read'),
  ('super_admin','commercial.manage'), ('group_admin','commercial.manage'), ('commercial_admin','commercial.manage'), ('finance_officer','commercial.manage'),
  ('super_admin','payments.record'), ('commercial_admin','payments.record'), ('finance_officer','payments.record'),
  ('super_admin','payments.reconcile'), ('commercial_admin','payments.reconcile'), ('finance_officer','payments.reconcile')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create type public.invoice_status as enum ('draft', 'issued', 'part_paid', 'paid', 'void');
create type public.payment_method as enum ('bank_transfer', 'cash', 'cheque', 'other');

create sequence private.invoice_seq;

create table public.invoices (
  id              uuid primary key default gen_random_uuid(),
  invoice_number  text unique,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  participant_id  uuid references public.profiles (id) on delete restrict,
  enrolment_id    uuid references public.enrolments (id) on delete restrict,
  currency        text not null check (currency ~ '^[A-Z]{3}$'),
  total_amount    numeric(14, 2) check (total_amount is null or total_amount >= 0),
  status          public.invoice_status not null default 'draft',
  due_on          date,
  issued_by       uuid references auth.users (id) on delete restrict,
  issued_at       timestamptz,
  void_reason     text,
  voided_by       uuid references auth.users (id) on delete restrict,
  voided_at       timestamptz,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null
);
create index invoices_org_idx on public.invoices (organisation_id, status);
create index invoices_participant_idx on public.invoices (participant_id);
create index invoices_enrolment_idx on public.invoices (enrolment_id);
create index invoices_issued_by_idx on public.invoices (issued_by);
create index invoices_voided_by_idx on public.invoices (voided_by);
create index invoices_created_by_idx on public.invoices (created_by);

create table public.invoice_lines (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete restrict,
  description text not null check (char_length(btrim(description)) between 1 and 300),
  quantity    numeric(10, 2) not null check (quantity > 0),
  unit_amount numeric(14, 2) not null check (unit_amount >= 0)
);
create index invoice_lines_invoice_idx on public.invoice_lines (invoice_id);

create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  invoice_id      uuid not null references public.invoices (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  amount          numeric(14, 2) not null check (amount > 0),
  method          public.payment_method not null,
  reference       text check (reference is null or char_length(reference) <= 100),
  received_on     date not null,
  recorded_by     uuid not null references auth.users (id) on delete restrict,
  recorded_at     timestamptz not null default now(),
  reversed_at     timestamptz,
  reversed_by     uuid references auth.users (id) on delete restrict,
  reverse_reason  text,
  reconciled_at   timestamptz,
  reconciled_by   uuid references auth.users (id) on delete restrict
);
create index payments_invoice_idx on public.payments (invoice_id);
create index payments_org_idx on public.payments (organisation_id);
create index payments_recorded_by_idx on public.payments (recorded_by);
create index payments_reversed_by_idx on public.payments (reversed_by);
create index payments_reconciled_by_idx on public.payments (reconciled_by);

create trigger invoices_audit after insert or update or delete on public.invoices for each row execute function private.audit_row_change();
create trigger invoice_lines_audit after insert or update or delete on public.invoice_lines for each row execute function private.audit_row_change();
create trigger payments_audit after insert or update or delete on public.payments for each row execute function private.audit_row_change();

revoke all on public.invoices, public.invoice_lines, public.payments from anon, authenticated;
grant select on public.invoices, public.invoice_lines, public.payments to authenticated;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.payments enable row level security;

-- all commercial writes go through the RPCs below (no direct insert/update grants)
create policy invoices_select on public.invoices for select to authenticated
  using ((participant_id = (select auth.uid()) and status <> 'draft' and private.current_account_active())
         or private.has_permission('commercial.read', organisation_id));
create policy invoice_lines_select on public.invoice_lines for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id));
create policy payments_select on public.payments for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id));

create or replace function private.invoice_outstanding(p_invoice uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(i.total_amount, 0) - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.reversed_at is null), 0)
  from public.invoices i where i.id = p_invoice;
$$;
revoke execute on function private.invoice_outstanding(uuid) from public, anon, authenticated;

create or replace function private.refresh_invoice_status(p_invoice uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_paid numeric; v_total numeric;
begin
  select total_amount into v_total from public.invoices where id = p_invoice and status in ('issued', 'part_paid', 'paid');
  if v_total is null then return; end if;
  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = p_invoice and reversed_at is null;
  update public.invoices set status = case when v_paid >= v_total and v_total > 0 then 'paid'::public.invoice_status
                                           when v_paid > 0 then 'part_paid'::public.invoice_status
                                           else 'issued'::public.invoice_status end
   where id = p_invoice;
end;
$$;
revoke execute on function private.refresh_invoice_status(uuid) from public, anon, authenticated;

create or replace function public.create_invoice(
  p_organisation_id uuid, p_participant_id uuid, p_enrolment_id uuid, p_currency text, p_due_on date, p_lines jsonb
) returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare v_row public.invoices; v_line jsonb;
begin
  if not private.has_permission('commercial.manage', p_organisation_id) then
    raise exception 'Not authorised to draft invoices' using errcode = '42501';
  end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'An invoice needs at least one line' using errcode = '22023';
  end if;
  if p_enrolment_id is not null and not exists (select 1 from public.enrolments e where e.id = p_enrolment_id and e.organisation_id = p_organisation_id) then
    raise exception 'The enrolment does not belong to this organisation' using errcode = '23514';
  end if;
  if p_participant_id is not null and not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant_id and m.organisation_id = p_organisation_id and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, due_on, created_by)
  values (p_organisation_id, p_participant_id, p_enrolment_id, upper(btrim(p_currency)), p_due_on, auth.uid()) returning * into v_row;
  for v_line in select * from jsonb_array_elements(p_lines) loop
    insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
    values (v_row.id, v_line ->> 'description', coalesce((v_line ->> 'quantity')::numeric, 1), (v_line ->> 'unit_amount')::numeric);
  end loop;
  return v_row;
end;
$$;

create or replace function public.issue_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_total numeric;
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
  select coalesce(sum(quantity * unit_amount), 0) into v_total from public.invoice_lines where invoice_id = p_invoice_id;
  update public.invoices
     set status = 'issued', total_amount = round(v_total, 2), issued_by = auth.uid(), issued_at = now(),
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
  if v_i.status in ('void', 'paid', 'part_paid') then
    raise exception 'A % invoice cannot be voided; reverse its payments first', v_i.status using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.payments where invoice_id = p_invoice_id and reversed_at is null) then
    raise exception 'Reverse the payments first' using errcode = '23514';
  end if;
  update public.invoices set status = 'void', void_reason = btrim(p_reason), voided_by = auth.uid(), voided_at = now() where id = p_invoice_id;
end;
$$;

create or replace function public.record_payment(p_invoice_id uuid, p_amount numeric, p_method public.payment_method, p_reference text, p_received_on date)
returns public.payments
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_row public.payments;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('payments.record', v_i.organisation_id) then
    raise exception 'Not authorised to record payments' using errcode = '42501';
  end if;
  if v_i.status not in ('issued', 'part_paid') then
    raise exception 'Payments can only be recorded on an issued, unpaid invoice' using errcode = '23514';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'The amount must be positive' using errcode = '22023'; end if;
  if p_received_on is null or p_received_on > current_date then
    raise exception 'The received date cannot be in the future' using errcode = '22023';
  end if;
  if p_amount > private.invoice_outstanding(p_invoice_id) then
    raise exception 'The amount exceeds what is outstanding (%)', private.invoice_outstanding(p_invoice_id) using errcode = '23514';
  end if;
  insert into public.payments (invoice_id, organisation_id, amount, method, reference, received_on, recorded_by)
  values (p_invoice_id, v_i.organisation_id, round(p_amount, 2), p_method, nullif(btrim(p_reference), ''), p_received_on, auth.uid())
  returning * into v_row;
  perform private.refresh_invoice_status(p_invoice_id);
  return v_row;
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
  update public.payments set reversed_at = now(), reversed_by = auth.uid(), reverse_reason = btrim(p_reason) where id = p_payment_id;
  perform private.refresh_invoice_status(v_p.invoice_id);
end;
$$;

create or replace function public.reconcile_payment(p_payment_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.payments;
begin
  select * into v_p from public.payments where id = p_payment_id for update;
  if v_p.id is null then raise exception 'Payment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('payments.reconcile', v_p.organisation_id) then
    raise exception 'Not authorised to reconcile payments' using errcode = '42501';
  end if;
  if v_p.reversed_at is not null then raise exception 'A reversed payment cannot be reconciled' using errcode = '23514'; end if;
  if v_p.recorded_by = auth.uid() then
    raise exception 'A payment must be reconciled by someone other than the person who recorded it' using errcode = '42501';
  end if;
  if v_p.reconciled_at is not null then raise exception 'Already reconciled' using errcode = '23514'; end if;
  update public.payments set reconciled_at = now(), reconciled_by = auth.uid() where id = p_payment_id;
end;
$$;

-- Receivables: sums of recorded data per currency, for organisations the caller may read. Nothing is converted.
create or replace function public.receivables_summary()
returns table (currency text, invoices_issued integer, invoiced numeric, received numeric, outstanding numeric, overdue numeric, unreconciled_payments integer)
language sql stable security definer set search_path = '' as $$
  with inv as (
    select i.id, i.currency, i.total_amount, i.due_on,
           coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.reversed_at is null), 0) as paid
    from public.invoices i
    where i.status in ('issued', 'part_paid', 'paid') and private.has_permission('commercial.read', i.organisation_id)
  )
  select inv.currency, count(*)::integer, sum(inv.total_amount), sum(inv.paid), sum(inv.total_amount - inv.paid),
         coalesce(sum(inv.total_amount - inv.paid) filter (where inv.due_on < current_date and inv.total_amount > inv.paid), 0),
         (select count(*)::integer from public.payments p join public.invoices i2 on i2.id = p.invoice_id
           where i2.currency = inv.currency and p.reversed_at is null and p.reconciled_at is null and private.has_permission('commercial.read', p.organisation_id))
  from inv group by inv.currency order by inv.currency;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.create_invoice(uuid, uuid, uuid, text, date, jsonb)', 'public.issue_invoice(uuid)', 'public.void_invoice(uuid, text)',
    'public.record_payment(uuid, numeric, public.payment_method, text, date)', 'public.reverse_payment(uuid, text)',
    'public.reconcile_payment(uuid)', 'public.receivables_summary()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
