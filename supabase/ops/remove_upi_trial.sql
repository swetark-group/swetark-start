-- UPI-TRIAL REMOVAL SCRIPT. NOT a migration and never run automatically.
-- Run it only when the Project Authority says the UPI trial is finished. It DELETES the trial data (orders, UTR attempts, invoices,
-- prices, settings). Enrolments created by approved orders are normal records and stay (enrolments are never hard-deleted).
-- Afterwards: delete the marked UPI-TRIAL blocks from the code (see UPI_TRIAL_CHANGES.md), delete src/upi-payment/, and run npm run db:types.
-- To keep the migration history consistent, also add a normal NEW migration that contains the same statements (never edit 20270134).

-- part 2 (20270135, 20270136): "fees not paid" keeps the 20270136 definition (it does not use any trial table); then drop the new objects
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
drop function if exists public.upi_trial_submit_payment(uuid, text, text, integer, text, text);
drop function if exists public.clear_upi_trial_qr();
drop function if exists public.set_upi_trial_qr(text, text);
drop policy if exists stdp_upi_trial_insert on storage.objects;
drop policy if exists stdp_upi_trial_select on storage.objects;
drop function if exists private.upi_trial_can_read_file(text);
drop function if exists private.upi_trial_can_write_file(text);
-- the bucket 'upi-trial' (QR image, payment screenshots) is NOT dropped here: empty or download it in the Supabase dashboard first
drop function if exists public.upi_trial_get_invoice(uuid);
drop function if exists public.upi_trial_reject(uuid, text);
drop function if exists public.upi_trial_approve(uuid);
drop function if exists public.upi_trial_admin_orders(text);
drop function if exists public.upi_trial_submit_utr(uuid, text);
drop function if exists public.upi_trial_my_orders();
drop function if exists public.upi_trial_get_order(uuid);
drop function if exists public.upi_trial_create_order(uuid, text);
drop function if exists public.set_upi_trial_price(uuid, integer, boolean);
drop function if exists public.set_upi_trial_settings(text, text, text, text, text);
drop function if exists public.set_upi_trial_enabled(boolean);
drop function if exists public.upi_trial_enabled();
drop function if exists private.upi_trial_order_json(public.upi_trial_orders, boolean);
drop function if exists private.upi_trial_expire_stale(uuid);
drop function if exists private.upi_trial_gst_split(integer, boolean);
drop function if exists private.upi_trial_fy(timestamptz);
drop function if exists private.upi_trial_state_ok(text);
drop table if exists public.upi_trial_invoices;
drop table if exists public.upi_trial_invoice_counters;
drop table if exists public.upi_trial_utr_attempts;
drop table if exists public.upi_trial_orders;
drop table if exists public.upi_trial_prices;
drop table if exists public.upi_trial_settings;
drop sequence if exists private.upi_trial_order_seq;
