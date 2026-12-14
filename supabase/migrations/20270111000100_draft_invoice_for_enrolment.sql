-- Phase 41: draft an invoice for an active enrolment on request (PD-13.7, continued). Proposed design.
-- Covers an enrolment approved before the programme had a fee. The same fee lookup as the approval trigger:
-- the enrolment organisation's fee first, otherwise the latest active fee for the programme in any organisation;
-- the invoice belongs to the fee's organisation. Never issued automatically.

create or replace function private.draft_enrolment_invoice(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee public.programme_fees; v_pname text; v_inv uuid;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then return null; end if;
  select * into v_fee from public.programme_fees
   where programme_id = v_e.programme_id and status = 'active'
   order by (organisation_id = v_e.organisation_id) desc, created_at desc limit 1;
  if v_fee.id is null then return null; end if;
  if exists (select 1 from public.invoices where enrolment_id = v_e.id and status <> 'void') then return null; end if;
  select name into v_pname from public.programmes where id = v_e.programme_id;
  insert into public.invoices (organisation_id, participant_id, enrolment_id, currency, created_by)
  values (v_fee.organisation_id, v_e.participant_id, v_e.id, v_fee.currency, auth.uid()) returning id into v_inv;
  insert into public.invoice_lines (invoice_id, description, quantity, unit_amount)
  values (v_inv, left('Programme fee: ' || v_pname, 300), 1, v_fee.amount);
  perform private.notify_org_managers(v_fee.organisation_id, 'commercial.manage', 'invoice.drafted',
    'Draft invoice ready: ' || v_pname, '/finance/invoices');
  return v_inv;
end;
$$;
revoke execute on function private.draft_enrolment_invoice(uuid) from public, anon, authenticated;

create or replace function private.draft_invoice_on_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    perform private.draft_enrolment_invoice(new.id);
  end if;
  return new;
end;
$$;

create or replace function public.draft_invoice_for_enrolment(p_enrolment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_fee_org uuid; v_inv uuid;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  select organisation_id into v_fee_org from public.programme_fees
   where programme_id = v_e.programme_id and status = 'active'
   order by (organisation_id = v_e.organisation_id) desc, created_at desc limit 1;
  if v_fee_org is null then raise exception 'No fee has been set for this programme yet' using errcode = '23514'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_fee_org), false) then
    raise exception 'Not authorised to draft invoices' using errcode = '42501';
  end if;
  if v_e.status <> 'active' then raise exception 'Only an active enrolment can be invoiced' using errcode = '23514'; end if;
  if exists (select 1 from public.invoices where enrolment_id = v_e.id and status <> 'void') then
    raise exception 'An invoice already exists for this enrolment' using errcode = '23514';
  end if;
  v_inv := private.draft_enrolment_invoice(p_enrolment_id);
  return v_inv;
end;
$$;

revoke execute on function public.draft_invoice_for_enrolment(uuid) from public, anon;
grant execute on function public.draft_invoice_for_enrolment(uuid) to authenticated;
