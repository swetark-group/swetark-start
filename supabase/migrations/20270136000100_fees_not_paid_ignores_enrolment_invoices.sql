-- "Fees not paid" no longer counts invoices that belong to a course enrolment. Requested by the Project Authority on 19 Dec 2026.
-- Reason: a course fee is paid BEFORE access (the UPI payment is approved first, then the course opens). The invoice that the system
-- auto-drafts when an enrolment becomes active is therefore not a debt, and it made every enrolled student look unpaid.
-- Invoices that are NOT linked to an enrolment (subscriptions, manual or organisation bills) still count, exactly as in Phase 64.
-- This replaces the UPI-specific exclusion added in 20270135, so the function no longer depends on the UPI trial tables.
-- Design PD-13.10 is a proposed design, not an approved decision.

create or replace function public.fees_not_paid()
returns table (participant_id uuid, invoice_count integer, unissued_count integer, outstanding numeric, currency text, oldest_due_on date)
language sql stable security definer set search_path = '' as $$
  with due as (
    select i.*, private.invoice_amount_due(i.id) as amount_due
      from public.invoices i
     where (select auth.uid()) is not null
       and private.current_account_active()
       and i.participant_id is not null
       and i.enrolment_id is null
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
