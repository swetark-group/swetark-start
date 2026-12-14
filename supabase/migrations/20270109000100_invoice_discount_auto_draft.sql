-- Phase 39: invoice discounts (PD-13.6) and a draft invoice created automatically when an
-- enrolment is approved (PD-13.7). Proposed designs, not approved numbered decisions.
-- No prices, discounts or tax rates are built in: staff type every figure.

-- ---- discount fields on the invoice (set on a draft; fixed when the invoice is issued)
alter table public.invoices
  add column discount_type   text check (discount_type in ('percent', 'amount')),
  add column discount_value  numeric(14, 2) check (discount_value is null or discount_value > 0),
  add column discount_reason text check (discount_reason is null or char_length(discount_reason) <= 300),
  add column discount_amount numeric(14, 2) check (discount_amount is null or discount_amount >= 0),
  add constraint invoices_discount_pair check ((discount_type is null) = (discount_value is null)),
  add constraint invoices_discount_percent_max check (discount_type is distinct from 'percent' or discount_value <= 100);

create or replace function public.set_invoice_discount(p_invoice_id uuid, p_type text, p_value numeric, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_sub numeric;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_i.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if v_i.status <> 'draft' then raise exception 'A discount can only be changed on a draft' using errcode = '23514'; end if;
  if p_type is null then
    update public.invoices set discount_type = null, discount_value = null, discount_reason = null, discount_amount = null where id = p_invoice_id;
    return;
  end if;
  if p_type not in ('percent', 'amount') then raise exception 'A discount is a percent or an amount' using errcode = '22023'; end if;
  if p_value is null or p_value <= 0 then raise exception 'A discount must be above zero' using errcode = '22023'; end if;
  if p_type = 'percent' and p_value > 100 then raise exception 'A percentage discount cannot exceed 100' using errcode = '22023'; end if;
  select coalesce(sum(quantity * unit_amount), 0) into v_sub from public.invoice_lines where invoice_id = p_invoice_id;
  if p_type = 'amount' and p_value > round(v_sub, 2) then
    raise exception 'The discount cannot be more than the invoice subtotal' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) > 300 then raise exception 'The reason is too long' using errcode = '22023'; end if;
  update public.invoices
     set discount_type = p_type, discount_value = round(p_value, 2), discount_reason = nullif(btrim(p_reason), ''), discount_amount = null
   where id = p_invoice_id;
end;
$$;

-- issue: total = (subtotal - discount) + tax on the discounted amount
create or replace function public.issue_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices; v_sub numeric; v_disc numeric := 0; v_taxable numeric; v_tax numeric := 0; v_name text; v_pct numeric;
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
  if v_i.discount_type = 'percent' then
    v_disc := round(v_sub * v_i.discount_value / 100, 2);
  elsif v_i.discount_type = 'amount' then
    v_disc := v_i.discount_value;
  end if;
  v_disc := least(v_disc, v_sub);
  v_taxable := v_sub - v_disc;
  if v_i.tax_rate_id is not null then
    select name, percent into v_name, v_pct from public.tax_rates where id = v_i.tax_rate_id;
    v_tax := round(v_taxable * v_pct / 100, 2);
  end if;
  update public.invoices
     set status = 'issued', subtotal = v_sub, discount_amount = case when v_i.discount_type is null then null else v_disc end,
         tax_name = v_name, tax_percent = v_pct, tax_amount = v_tax, total_amount = v_taxable + v_tax,
         issued_by = auth.uid(), issued_at = now(),
         invoice_number = 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.invoice_seq')::text, 6, '0')
   where id = p_invoice_id returning * into v_i;
  if v_i.participant_id is not null then
    perform private.notify(v_i.participant_id, 'invoice.issued', 'Invoice ' || v_i.invoice_number || ' issued', null, '/participant/invoices');
  end if;
  return v_i;
end;
$$;

-- ---- a draft invoice is created when an enrolment is approved (PD-13.7)
-- The programme fee is used: the one set for the enrolment's own organisation if there is one,
-- otherwise the latest active fee for that programme in any organisation. The invoice belongs to the
-- organisation that holds the fee, so its finance staff see it. Nothing is issued automatically.
create or replace function private.draft_invoice_on_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_fee public.programme_fees; v_pname text; v_inv uuid;
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    select * into v_fee from public.programme_fees
     where programme_id = new.programme_id and status = 'active'
     order by (organisation_id = new.organisation_id) desc, created_at desc limit 1;
    if v_fee.id is not null
       and not exists (select 1 from public.invoices where enrolment_id = new.id and status <> 'void') then
      select name into v_pname from public.programmes where id = new.programme_id;
      insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, created_by)
      values (v_fee.organisation_id, new.participant_id, new.id, v_fee.currency, auth.uid()) returning id into v_inv;
      insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
      values (v_inv, left('Programme fee: ' || v_pname, 300), 1, v_fee.amount);
      perform private.notify_org_managers(v_fee.organisation_id, 'commercial.manage', 'invoice.drafted',
        'Draft invoice ready: ' || v_pname, '/finance/invoices');
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function private.draft_invoice_on_approval() from public, anon, authenticated;

create trigger enrolments_draft_invoice after update of status on public.enrolments
  for each row execute function private.draft_invoice_on_approval();

revoke execute on function public.set_invoice_discount(uuid, text, numeric, text), public.issue_invoice(uuid) from public, anon;
grant execute on function public.set_invoice_discount(uuid, text, numeric, text), public.issue_invoice(uuid) to authenticated;
