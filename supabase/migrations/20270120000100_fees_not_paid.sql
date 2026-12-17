-- Phase 63 (proposed design PD-13.10): "Fees not paid" against a person's name.
-- A person has fees not paid when they have an issued or part-paid invoice with a balance still due
-- (credit notes, payments and refunds already taken into account). Zero-amount invoices (free for students)
-- and draft or void invoices never count.
--
-- Who sees what: the person sees their own invoices; holders of commercial.read see the amount;
-- holders of learning.enrolments.manage or admin.users.read in the invoice's organisation see only that fees
-- are not paid (the amount comes back empty).
create or replace function public.fees_not_paid()
returns table (participant_id uuid, invoice_count integer, outstanding numeric, currency text, oldest_due_on date)
language sql stable security definer set search_path = '' as $$
  select i.participant_id,
         count(*)::integer,
         sum(case when i.participant_id = (select auth.uid()) or coalesce(private.has_permission('commercial.read', i.organisation_id), false)
                  then private.invoice_outstanding(i.id) end),
         i.currency,
         min(i.due_on)
    from public.invoices i
   where (select auth.uid()) is not null
     and private.current_account_active()
     and i.participant_id is not null
     and i.status in ('issued', 'part_paid')
     and coalesce(i.total_amount, 0) > 0
     and private.invoice_outstanding(i.id) > 0
     and (i.participant_id = (select auth.uid())
          or coalesce(private.has_permission('commercial.read', i.organisation_id), false)
          or coalesce(private.has_permission('learning.enrolments.manage', i.organisation_id), false)
          or coalesce(private.has_permission('admin.users.read', i.organisation_id), false))
   group by i.participant_id, i.currency;
$$;
revoke execute on function public.fees_not_paid() from public, anon;
grant execute on function public.fees_not_paid() to authenticated;
