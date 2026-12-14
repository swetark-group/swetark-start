-- Phase 40: tax rates shared by every organisation (PD-13.8). Proposed design, not an approved numbered decision.
-- A shared rate has no organisation (organisation_id is null) and can be chosen on any organisation's invoice or
-- quotation. Setting or retiring a shared rate is for a Super Administrator only (commercial.credit.approve is
-- held by that role alone). Organisation-specific rates keep working as before. No tax rate is built in.

alter table public.tax_rates alter column organisation_id drop not null;
create unique index tax_rates_shared_uk on public.tax_rates (lower(name)) where organisation_id is null and status = 'active';

-- reading: the existing select policy already treats a null organisation as "anywhere", so anyone who can read
-- commercial data in any organisation can see a shared rate.

create or replace function public.set_tax_rate(p_org uuid, p_name text, p_percent numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null then
    if not coalesce(private.has_permission('commercial.credit.approve', null), false) then
      raise exception 'Only a Super Administrator can set a tax rate for every organisation' using errcode = '42501';
    end if;
  elsif not coalesce(private.has_permission('commercial.manage', p_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) = 0 or p_percent is null or p_percent < 0 or p_percent > 100 then
    raise exception 'Enter a name and a percentage from 0 to 100' using errcode = '22023';
  end if;
  update public.tax_rates set status = 'inactive'
   where organisation_id is not distinct from p_org and lower(name) = lower(btrim(p_name)) and status = 'active';
  insert into public.tax_rates (organisation_id, name, percent, created_by)
  values (p_org, btrim(p_name), round(p_percent, 2), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_tax_rate(p_rate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.tax_rates where id = p_rate_id;
  if not found then raise exception 'Tax rate not found' using errcode = 'P0002'; end if;
  if v_org is null then
    if not coalesce(private.has_permission('commercial.credit.approve', null), false) then
      raise exception 'Only a Super Administrator can retire a tax rate shared by every organisation' using errcode = '42501';
    end if;
  elsif not coalesce(private.has_permission('commercial.manage', v_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  update public.tax_rates set status = 'inactive' where id = p_rate_id;
end;
$$;

-- choosing a rate: the organisation's own or a shared one
create or replace function public.set_invoice_tax(p_invoice_id uuid, p_rate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_i public.invoices;
begin
  select * into v_i from public.invoices where id = p_invoice_id for update;
  if v_i.id is null then raise exception 'Invoice not found' using errcode = 'P0002'; end if;
  if not private.has_permission('commercial.manage', v_i.organisation_id) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if v_i.status <> 'draft' then raise exception 'Tax can only be changed on a draft' using errcode = '23514'; end if;
  if p_rate_id is not null and not exists (select 1 from public.tax_rates t where t.id = p_rate_id
       and (t.organisation_id = v_i.organisation_id or t.organisation_id is null) and t.status = 'active') then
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
  if p_tax_rate_id is not null and not exists (select 1 from public.tax_rates t where t.id = p_tax_rate_id
       and (t.organisation_id = v_e.organisation_id or t.organisation_id is null) and t.status = 'active') then
    raise exception 'That tax rate is not available for this organisation' using errcode = '23514';
  end if;
  select name into v_pname from public.programmes where id = v_e.programme_id;
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, due_on, tax_rate_id, created_by)
  values (v_e.organisation_id, v_e.participant_id, v_e.id, v_fee.currency, p_due_on, p_tax_rate_id, auth.uid()) returning * into v_row;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount) values (v_row.id, left('Programme fee: ' || v_pname, 300), 1, v_fee.amount);
  return v_row;
end;
$$;

create or replace function public.create_quotation(p_org uuid, p_participant uuid, p_currency text, p_valid_until date, p_tax_rate uuid, p_lines jsonb)
returns public.quotations language plpgsql security definer set search_path = '' as $$
declare v_q public.quotations; v_line jsonb;
begin
  if not private.has_permission('commercial.manage', p_org) then raise exception 'Not authorised' using errcode = '42501'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'A quotation needs at least one line' using errcode = '22023'; end if;
  if not exists (select 1 from public.organisation_memberships m where m.user_id = p_participant and m.organisation_id = p_org and m.status = 'active') then
    raise exception 'The participant is not a member of this organisation' using errcode = '23514';
  end if;
  if p_tax_rate is not null and not exists (select 1 from public.tax_rates t where t.id = p_tax_rate
       and (t.organisation_id = p_org or t.organisation_id is null) and t.status = 'active') then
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

revoke execute on function public.set_tax_rate(uuid, text, numeric), public.retire_tax_rate(uuid), public.set_invoice_tax(uuid, uuid),
  public.create_invoice_from_enrolment(uuid, date, uuid), public.create_quotation(uuid, uuid, text, date, uuid, jsonb) from public, anon;
grant execute on function public.set_tax_rate(uuid, text, numeric), public.retire_tax_rate(uuid), public.set_invoice_tax(uuid, uuid),
  public.create_invoice_from_enrolment(uuid, date, uuid), public.create_quotation(uuid, uuid, text, date, uuid, jsonb) to authenticated;
