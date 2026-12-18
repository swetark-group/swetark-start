-- Phase 73 (M13): subscriptions and revenue recognition, MANUAL — proposed designs PD-13.11 and PD-13.12 (not approved decisions).
-- Built on the Project Authority's instruction of 18 Dec 2026 ("complete all modules ... other than" payment gateway, study
-- assistant, messages and SMS, e-mail, background jobs). Because background jobs are on hold:
--   * NOTHING is invoiced automatically. A subscription lists which billing periods are due; a finance user presses one button per
--     period, which drafts an invoice (never issued automatically) and records that the period has been billed (once only).
--   * NO payment gateway; payments are still recorded by hand.
--   * NO amount is built in: every amount is typed in by an administrator.
-- Revenue recognition is a straight-line, day-by-day spread of an invoice's net amount (before tax, after discount, less approved
-- credit notes in proportion) over a service period, or all on the issue date when no service period is set. This is a proposed
-- accounting policy that finance must confirm; it is a report, not accounting entries.

create table public.subscriptions (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  participant_id  uuid references public.profiles (id) on delete restrict,
  description     text not null check (char_length(btrim(description)) between 3 and 200),
  currency        text not null check (currency ~ '^[A-Z]{3}$'),
  amount          numeric(14, 2) not null check (amount > 0),
  period_months   integer not null check (period_months in (1, 3, 6, 12)),
  starts_on       date not null,
  ends_on         date,
  status          text not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_at    timestamptz,
  cancelled_by    uuid references auth.users (id) on delete restrict,
  cancel_reason   text,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  check (ends_on is null or ends_on >= starts_on)
);
create index subscriptions_org_idx on public.subscriptions (organisation_id, status);
create index subscriptions_participant_idx on public.subscriptions (participant_id);
create index subscriptions_cancelled_by_idx on public.subscriptions (cancelled_by);
create index subscriptions_created_by_idx on public.subscriptions (created_by);

create table public.subscription_invoices (
  subscription_id uuid not null references public.subscriptions (id) on delete restrict,
  period_start    date not null,
  period_end      date not null,
  invoice_id      uuid not null unique references public.invoices (id) on delete restrict,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  primary key (subscription_id, period_start)
);
create index subscription_invoices_created_by_idx on public.subscription_invoices (created_by);

create table public.revenue_schedules (
  invoice_id      uuid primary key references public.invoices (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  service_start   date not null,
  service_end     date not null,
  set_by          uuid references auth.users (id) on delete set null,
  set_at          timestamptz not null default now(),
  check (service_end >= service_start)
);
create index revenue_schedules_org_idx on public.revenue_schedules (organisation_id);
create index revenue_schedules_set_by_idx on public.revenue_schedules (set_by);

create trigger subscriptions_audit after insert or update or delete on public.subscriptions for each row execute function private.audit_row_change();
create trigger subscription_invoices_audit after insert or update or delete on public.subscription_invoices for each row execute function private.audit_row_change();
create trigger revenue_schedules_audit after insert or update or delete on public.revenue_schedules for each row execute function private.audit_row_change();

revoke all on public.subscriptions, public.subscription_invoices, public.revenue_schedules from anon, authenticated;
grant select on public.subscriptions, public.subscription_invoices, public.revenue_schedules to authenticated;
alter table public.subscriptions enable row level security;
alter table public.subscription_invoices enable row level security;
alter table public.revenue_schedules enable row level security;
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (coalesce(private.has_permission('commercial.read', organisation_id), false));
create policy subscription_invoices_select on public.subscription_invoices for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.id = subscription_id));
create policy revenue_schedules_select on public.revenue_schedules for select to authenticated
  using (coalesce(private.has_permission('commercial.read', organisation_id), false));

-- ---- subscriptions
create or replace function public.create_subscription(
  p_org uuid, p_participant uuid, p_description text, p_currency text, p_amount numeric, p_period_months integer, p_starts_on date, p_ends_on date
) returns public.subscriptions
language plpgsql security definer set search_path = '' as $$
declare v_row public.subscriptions;
begin
  if p_org is null or not coalesce(private.has_permission('commercial.manage', p_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_participant is not null and not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant and m.organisation_id = p_org and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  insert into public.subscriptions (organisation_id, participant_id, description, currency, amount, period_months, starts_on, ends_on, created_by)
  values (p_org, p_participant, btrim(p_description), upper(btrim(p_currency)), p_amount, p_period_months, p_starts_on, p_ends_on, auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.cancel_subscription(p_subscription uuid, p_reason text)
returns public.subscriptions
language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions;
begin
  select * into v_s from public.subscriptions where id = p_subscription for update;
  if v_s.id is null then raise exception 'Subscription not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_s.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_s.status <> 'active' then raise exception 'This subscription is already cancelled' using errcode = '23514'; end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then raise exception 'Give a reason (at least 5 characters)' using errcode = '22023'; end if;
  update public.subscriptions set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = btrim(p_reason)
   where id = p_subscription returning * into v_s;
  return v_s;
end;
$$;

-- the billing periods that have started (up to today), with the invoice raised for each, if any
create or replace function public.subscription_periods(p_subscription uuid)
returns table (period_start date, period_end date, invoice_id uuid, invoice_number text, invoice_status public.invoice_status)
language plpgsql stable security definer set search_path = '' as $$
declare v_s public.subscriptions; v_start date; v_n integer := 0; v_stop date;
begin
  select * into v_s from public.subscriptions where id = p_subscription;
  if v_s.id is null or not coalesce(private.has_permission('commercial.read', v_s.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  v_stop := least(current_date, coalesce(v_s.cancelled_at::date, current_date), coalesce(v_s.ends_on, current_date));
  v_start := v_s.starts_on;
  while v_start <= v_stop and v_n < 600 loop
    period_start := v_start;
    period_end := least((v_start + make_interval(months => v_s.period_months))::date - 1, coalesce(v_s.ends_on, '9999-12-31'::date));
    select si.invoice_id, i.invoice_number, i.status into invoice_id, invoice_number, invoice_status
      from public.subscription_invoices si join public.invoices i on i.id = si.invoice_id
     where si.subscription_id = p_subscription and si.period_start = v_start;
    if not found then invoice_id := null; invoice_number := null; invoice_status := null; end if;
    return next;
    v_start := (v_start + make_interval(months => v_s.period_months))::date;
    v_n := v_n + 1;
  end loop;
end;
$$;

-- draft the invoice for one billing period (never issued here) and remember that the period has been billed
create or replace function public.create_subscription_invoice(p_subscription uuid, p_period_start date, p_due_on date)
returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions; v_p record; v_inv public.invoices;
begin
  select * into v_s from public.subscriptions where id = p_subscription for update;
  if v_s.id is null then raise exception 'Subscription not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_s.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_s.status <> 'active' then raise exception 'This subscription is cancelled' using errcode = '23514'; end if;
  select * into v_p from public.subscription_periods(p_subscription) sp where sp.period_start = p_period_start;
  if v_p.period_start is null then raise exception 'That is not a billing period that has started' using errcode = '23514'; end if;
  if v_p.invoice_id is not null then raise exception 'That period has already been invoiced' using errcode = '23505'; end if;
  v_inv := public.create_invoice(
    v_s.organisation_id, v_s.participant_id, null, v_s.currency, p_due_on,
    jsonb_build_array(jsonb_build_object(
      'description', left(v_s.description || ' (' || to_char(v_p.period_start, 'DD Mon YYYY') || ' to ' || to_char(v_p.period_end, 'DD Mon YYYY') || ')', 300),
      'quantity', 1, 'unit_amount', v_s.amount)));
  insert into public.subscription_invoices (subscription_id, period_start, period_end, invoice_id, created_by)
  values (p_subscription, v_p.period_start, v_p.period_end, v_inv.id, auth.uid());
  insert into public.revenue_schedules (invoice_id, organisation_id, service_start, service_end, set_by)
  values (v_inv.id, v_s.organisation_id, v_p.period_start, v_p.period_end, auth.uid());
  return v_inv;
end;
$$;

-- ---- revenue recognition
create or replace function public.set_revenue_schedule(p_invoice uuid, p_start date, p_end date)
returns public.revenue_schedules
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_row public.revenue_schedules;
begin
  select * into v_i from public.invoices where id = p_invoice;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_i.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_i.status = 'void' then raise exception 'A void invoice has no revenue' using errcode = '23514'; end if;
  if p_start is null or p_end is null or p_end < p_start then raise exception 'The service period must end on or after it starts' using errcode = '22023'; end if;
  insert into public.revenue_schedules (invoice_id, organisation_id, service_start, service_end, set_by)
  values (p_invoice, v_i.organisation_id, p_start, p_end, auth.uid())
  on conflict (invoice_id) do update set service_start = excluded.service_start, service_end = excluded.service_end, set_by = auth.uid(), set_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.clear_revenue_schedule(p_invoice uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.revenue_schedules where invoice_id = p_invoice;
  if v_org is null then raise exception 'No service period is set for this invoice' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if exists (select 1 from public.subscription_invoices si where si.invoice_id = p_invoice) then
    raise exception 'A subscription invoice always keeps its billing period' using errcode = '23514';
  end if;
  delete from public.revenue_schedules where invoice_id = p_invoice;
end;
$$;

-- cumulative revenue recognised up to and including day p_day
create or replace function private.recognised_through(p_basis numeric, p_svc_start date, p_svc_end date, p_issued date, p_day date)
returns numeric language sql immutable set search_path = '' as $$
  select case
    when p_svc_start is null then case when p_issued <= p_day then p_basis else 0 end
    else round(p_basis * least(greatest(p_day - p_svc_start + 1, 0), p_svc_end - p_svc_start + 1)::numeric / (p_svc_end - p_svc_start + 1), 2)
  end;
$$;

create or replace function public.revenue_recognition(p_start date, p_end date)
returns table (
  invoice_id uuid, invoice_number text, organisation_id uuid, organisation_name text, currency text, invoice_status public.invoice_status,
  basis numeric, method text, service_start date, service_end date, recognised_before numeric, recognised_in_period numeric, deferred_at_end numeric
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_start is null or p_end is null or p_end < p_start then
    raise exception 'The period must end on or after it starts' using errcode = '22023';
  end if;
  return query
  with b as (
    select i.id, i.invoice_number, i.organisation_id, o.name as org_name, i.currency, i.status, i.issued_at::date as issued_on,
           round(greatest(
             (coalesce(i.subtotal, 0) - coalesce(i.discount_amount, 0))
             * (1 - case when coalesce(i.total_amount, 0) > 0
                         then least(coalesce((select sum(c.amount) from public.credit_notes c where c.invoice_id = i.id and c.status = 'approved'), 0) / i.total_amount, 1)
                         else 0 end), 0), 2) as basis,
           rs.service_start, rs.service_end
      from public.invoices i
      join public.organisations o on o.id = i.organisation_id
      left join public.revenue_schedules rs on rs.invoice_id = i.id
     where i.issued_at is not null and i.status <> 'void' and i.status <> 'draft'
       and coalesce(private.has_permission('commercial.read', i.organisation_id), false)
  )
  select b.id, b.invoice_number, b.organisation_id, b.org_name, b.currency, b.status, b.basis,
         case when b.service_start is null then 'On the issue date' else 'Spread over the service period' end,
         b.service_start, b.service_end,
         private.recognised_through(b.basis, b.service_start, b.service_end, b.issued_on, p_start - 1),
         private.recognised_through(b.basis, b.service_start, b.service_end, b.issued_on, p_end)
           - private.recognised_through(b.basis, b.service_start, b.service_end, b.issued_on, p_start - 1),
         b.basis - private.recognised_through(b.basis, b.service_start, b.service_end, b.issued_on, p_end)
    from b
   where b.basis > 0
   order by b.invoice_number;
end;
$$;

revoke execute on function public.create_subscription(uuid, uuid, text, text, numeric, integer, date, date) from public, anon;
revoke execute on function public.cancel_subscription(uuid, text) from public, anon;
revoke execute on function public.subscription_periods(uuid) from public, anon;
revoke execute on function public.create_subscription_invoice(uuid, date, date) from public, anon;
revoke execute on function public.set_revenue_schedule(uuid, date, date) from public, anon;
revoke execute on function public.clear_revenue_schedule(uuid) from public, anon;
revoke execute on function private.recognised_through(numeric, date, date, date, date) from public, anon, authenticated;
revoke execute on function public.revenue_recognition(date, date) from public, anon;
grant execute on function public.create_subscription(uuid, uuid, text, text, numeric, integer, date, date) to authenticated;
grant execute on function public.cancel_subscription(uuid, text) to authenticated;
grant execute on function public.subscription_periods(uuid) to authenticated;
grant execute on function public.create_subscription_invoice(uuid, date, date) to authenticated;
grant execute on function public.set_revenue_schedule(uuid, date, date) to authenticated;
grant execute on function public.clear_revenue_schedule(uuid) to authenticated;
grant execute on function public.revenue_recognition(date, date) to authenticated;
