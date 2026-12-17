-- Phase 64 (proposed design PD-13.10, extended): a draft invoice with an amount above zero also counts as
-- "fees not paid" for staff, because the fee is due but the invoice has not been issued yet.
-- The person themselves is only told about invoices that have been issued to them (drafts are hidden from them).
-- The amount of a draft is worked out the same way issuing works it out: lines, less discount, plus tax.

create or replace function private.invoice_amount_due(p_invoice uuid)
returns numeric language plpgsql stable security definer set search_path = '' as $$
declare v_i public.invoices; v_sub numeric; v_disc numeric := 0; v_taxable numeric; v_tax numeric := 0; v_pct numeric;
begin
  select * into v_i from public.invoices where id = p_invoice;
  if v_i.id is null then return 0; end if;
  if v_i.status <> 'draft' then return private.invoice_outstanding(p_invoice); end if;
  select round(coalesce(sum(quantity * unit_amount), 0), 2) into v_sub from public.invoice_lines where invoice_id = p_invoice;
  if v_i.discount_type = 'percent' then
    v_disc := round(v_sub * v_i.discount_value / 100, 2);
  elsif v_i.discount_type = 'amount' then
    v_disc := v_i.discount_value;
  end if;
  v_disc := least(v_disc, v_sub);
  v_taxable := v_sub - v_disc;
  if v_i.tax_rate_id is not null then
    select percent into v_pct from public.tax_rates where id = v_i.tax_rate_id;
    v_tax := round(v_taxable * coalesce(v_pct, 0) / 100, 2);
  end if;
  return v_taxable + v_tax;
end;
$$;
revoke execute on function private.invoice_amount_due(uuid) from public, anon, authenticated;

drop function public.fees_not_paid();
create function public.fees_not_paid()
returns table (participant_id uuid, invoice_count integer, unissued_count integer, outstanding numeric, currency text, oldest_due_on date)
language sql stable security definer set search_path = '' as $$
  with due as (
    select i.*, private.invoice_amount_due(i.id) as amount_due
      from public.invoices i
     where (select auth.uid()) is not null
       and private.current_account_active()
       and i.participant_id is not null
       and i.status in ('draft', 'issued', 'part_paid')
       and (i.status <> 'draft' or i.participant_id <> (select auth.uid()))
       and (i.participant_id = (select auth.uid())
            or coalesce(private.has_permission('commercial.read', i.organisation_id), false)
            or coalesce(private.has_permission('learning.enrolments.manage', i.organisation_id), false)
            or coalesce(private.has_permission('admin.users.read', i.organisation_id), false))
  )
  select d.participant_id,
         count(*)::integer,
         (count(*) filter (where d.status = 'draft'))::integer,
         sum(case when d.participant_id = (select auth.uid()) or coalesce(private.has_permission('commercial.read', d.organisation_id), false)
                  then d.amount_due end),
         d.currency,
         min(d.due_on)
    from due d
   where d.amount_due > 0
   group by d.participant_id, d.currency;
$$;
revoke execute on function public.fees_not_paid() from public, anon;
grant execute on function public.fees_not_paid() to authenticated;
