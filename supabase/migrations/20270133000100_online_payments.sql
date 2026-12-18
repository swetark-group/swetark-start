-- Phase 78 — proposed design PD-13.15 (online payment of issued invoices, Razorpay first).
-- Requested by the Project Authority on 18 Dec 2026: "start working on payment gateway", provider Razorpay (the platform is not
-- final: "we have not yet decided the platform yet but till then continue on razorpay"), scope: issued invoices only.
--   * PROVIDER-NEUTRAL records: `online_payments` holds each attempt (provider, order id, payment id, amount, status). Only the Edge
--     Function `payments` knows Razorpay. Changing provider later means a new adapter in that function and new keys; the tables,
--     the Pay now button and the way a confirmed payment is recorded on an invoice stay the same.
--   * The person pays the OUTSTANDING balance of their own issued (or part-paid) invoice, in INR only for now.
--   * A payment is recorded on the invoice ONLY by the server after the provider confirms it (a signed browser confirmation or a
--     signed webhook); never because the browser says so. The recorded payment uses method 'other' with provider and payment id.
--   * A confirmed payment that cannot be applied cleanly (invoice no longer payable, or more than outstanding) is kept and flagged
--     for finance to review; it is never dropped. Refunds stay manual (money is paid back in the provider's dashboard).
--   * A Super Administrator must switch online payments on (default OFF), after the keys are added in Supabase.

alter table public.payments
  add column provider text check (provider is null or provider in ('razorpay')),
  add column provider_payment_id text check (provider_payment_id is null or char_length(provider_payment_id) <= 100),
  add check ((provider is null) = (provider_payment_id is null));
create unique index payments_provider_payment_uidx on public.payments (provider, provider_payment_id) where provider_payment_id is not null;

create table public.online_payment_settings (
  id         boolean primary key default true check (id),
  enabled    boolean not null default false,
  provider   text not null default 'razorpay' check (provider in ('razorpay')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.online_payment_settings default values;
create index online_payment_settings_updated_by_idx on public.online_payment_settings (updated_by);
create trigger online_payment_settings_audit after insert or update or delete on public.online_payment_settings for each row execute function private.audit_row_change();
alter table public.online_payment_settings enable row level security;
revoke all on public.online_payment_settings from anon, authenticated;
grant select on public.online_payment_settings to authenticated;
create policy online_payment_settings_select on public.online_payment_settings for select to authenticated using (true);

create table public.online_payments (
  id                  uuid primary key default gen_random_uuid(),
  invoice_id          uuid not null references public.invoices (id) on delete restrict,
  organisation_id     uuid not null references public.organisations (id) on delete restrict,
  user_id             uuid not null references auth.users (id) on delete restrict,
  provider            text not null check (provider in ('razorpay')),
  amount              numeric(14, 2) not null check (amount > 0),
  currency            text not null check (currency ~ '^[A-Z]{3}$'),
  status              text not null default 'created' check (status in ('created', 'paid', 'failed')),
  provider_order_id   text check (provider_order_id is null or char_length(provider_order_id) <= 100),
  provider_payment_id text check (provider_payment_id is null or char_length(provider_payment_id) <= 100),
  payment_id          uuid references public.payments (id) on delete restrict,
  review_note         text check (review_note is null or char_length(review_note) <= 300),
  failure_message     text check (failure_message is null or char_length(failure_message) <= 300),
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
create unique index online_payments_order_uidx on public.online_payments (provider, provider_order_id) where provider_order_id is not null;
create index online_payments_invoice_idx on public.online_payments (invoice_id, status);
create index online_payments_org_idx on public.online_payments (organisation_id);
create index online_payments_user_idx on public.online_payments (user_id);
create index online_payments_payment_idx on public.online_payments (payment_id);
create trigger online_payments_audit after insert or update or delete on public.online_payments for each row execute function private.audit_row_change();
alter table public.online_payments enable row level security;
revoke all on public.online_payments from anon, authenticated;
grant select on public.online_payments to authenticated;
create policy online_payments_select on public.online_payments for select to authenticated
  using (user_id = (select auth.uid()) or coalesce(private.has_permission('commercial.read', organisation_id), false));

-- ---- switch
create or replace function public.online_payments_enabled()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.online_payment_settings), false);
$$;

create or replace function public.set_online_payments_enabled(p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can switch online payments' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  update public.online_payment_settings set enabled = p_enabled, updated_at = now(), updated_by = auth.uid();
end;
$$;

-- ---- begin a payment (called as the signed-in person, by the Edge Function)
create or replace function public.begin_online_payment(p_invoice uuid)
returns table (online_payment_id uuid, amount numeric, amount_minor bigint, currency text, invoice_number text, provider text, provider_order_id text)
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_out numeric; v_prov text; v_row public.online_payments;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce((select s.enabled from public.online_payment_settings s), false) then
    raise exception 'Online payment is not switched on yet' using errcode = '55000';
  end if;
  select s.provider into v_prov from public.online_payment_settings s;
  select * into v_i from public.invoices where id = p_invoice for update;
  if v_i.id is null or v_i.participant_id is distinct from auth.uid() then
    raise exception 'Invoice not found' using errcode = 'P0002';
  end if;
  if v_i.status not in ('issued', 'part_paid') then raise exception 'This invoice cannot be paid online' using errcode = '23514'; end if;
  if v_i.currency <> 'INR' then raise exception 'Online payment is available for INR invoices only' using errcode = '23514'; end if;
  v_out := round(private.invoice_outstanding(p_invoice), 2);
  if v_out is null or v_out <= 0 then raise exception 'Nothing is outstanding on this invoice' using errcode = '23514'; end if;
  -- reuse an open attempt for the same amount made in the last 30 minutes (a closed or reloaded checkout window)
  select * into v_row from public.online_payments o
   where o.invoice_id = p_invoice and o.user_id = auth.uid() and o.status = 'created' and o.amount = v_out
     and o.created_at > now() - interval '30 minutes' order by o.created_at desc limit 1;
  if v_row.id is null then
    insert into public.online_payments (invoice_id, organisation_id, user_id, provider, amount, currency)
    values (p_invoice, v_i.organisation_id, auth.uid(), v_prov, v_out, v_i.currency) returning * into v_row;
  end if;
  return query select v_row.id, v_row.amount, (v_row.amount * 100)::bigint, v_row.currency, v_i.invoice_number, v_row.provider, v_row.provider_order_id;
end;
$$;

-- ---- server-only steps (service role): remember the provider order, apply a confirmed payment, record a failure
create or replace function public.online_payment_set_order(p_id uuid, p_order_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_order_id is null or char_length(p_order_id) not between 3 and 100 then raise exception 'Bad order id' using errcode = '22023'; end if;
  update public.online_payments set provider_order_id = p_order_id where id = p_id and status = 'created' and provider_order_id is null;
  if not found then
    if not exists (select 1 from public.online_payments where id = p_id and provider_order_id = p_order_id) then
      raise exception 'Payment attempt not found' using errcode = 'P0002';
    end if;
  end if;
end;
$$;

-- who may confirm: only the server. Idempotent: confirming the same provider payment twice does nothing the second time.
create or replace function public.online_payment_confirm(p_order_id text, p_provider_payment_id text, p_amount_minor bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_o public.online_payments; v_i public.invoices; v_out numeric; v_pay public.payments; v_note text;
begin
  select * into v_o from public.online_payments where provider_order_id = p_order_id for update;
  if v_o.id is null then raise exception 'Payment attempt not found' using errcode = 'P0002'; end if;
  if v_o.status = 'paid' then return jsonb_build_object('status', 'already_paid', 'online_payment_id', v_o.id); end if;
  if p_provider_payment_id is null or char_length(p_provider_payment_id) not between 3 and 100 then
    raise exception 'Bad payment id' using errcode = '22023';
  end if;
  if p_amount_minor is distinct from (v_o.amount * 100)::bigint then
    update public.online_payments set status = 'failed', failure_message = 'The amount paid did not match the amount asked for; check the provider dashboard.'
     where id = v_o.id;
    return jsonb_build_object('status', 'amount_mismatch', 'online_payment_id', v_o.id);
  end if;
  select * into v_i from public.invoices where id = v_o.invoice_id for update;
  if v_i.status in ('issued', 'part_paid') then
    v_out := private.invoice_outstanding(v_i.id);
    if v_o.amount > v_out then v_note := 'Paid more than was outstanding; review and refund the difference.'; end if;
    insert into public.payments (invoice_id, organisation_id, amount, method, reference, received_on, recorded_by, provider, provider_payment_id)
    values (v_i.id, v_i.organisation_id, v_o.amount, 'other', left(p_provider_payment_id, 100), (now() at time zone 'Asia/Kolkata')::date, v_o.user_id, v_o.provider, p_provider_payment_id)
    returning * into v_pay;
    perform private.refresh_invoice_status(v_i.id);
  else
    v_note := 'The invoice was no longer payable (' || v_i.status || ') when the payment arrived; refund it in the provider dashboard.';
  end if;
  update public.online_payments
     set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment_id, payment_id = v_pay.id, review_note = v_note
   where id = v_o.id;
  return jsonb_build_object('status', case when v_note is null then 'paid' else 'paid_needs_review' end, 'online_payment_id', v_o.id);
end;
$$;

create or replace function public.online_payment_failed(p_order_id text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.online_payments set status = 'failed', failure_message = left(coalesce(p_message, 'The payment failed.'), 300)
   where provider_order_id = p_order_id and status = 'created';
end;
$$;

revoke execute on function public.online_payments_enabled(), public.set_online_payments_enabled(boolean), public.begin_online_payment(uuid) from public, anon;
grant execute on function public.online_payments_enabled(), public.set_online_payments_enabled(boolean), public.begin_online_payment(uuid) to authenticated;
revoke execute on function public.online_payment_set_order(uuid, text), public.online_payment_confirm(text, text, bigint),
  public.online_payment_failed(text, text) from public, anon, authenticated;
grant execute on function public.online_payment_set_order(uuid, text), public.online_payment_confirm(text, text, bigint),
  public.online_payment_failed(text, text) to service_role;
