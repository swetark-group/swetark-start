-- UPI-TRIAL REMOVAL SCRIPT. NOT a migration and never run automatically.
-- Run it only when the Project Authority says the UPI trial is finished. It DELETES the trial data (orders, UTR attempts, invoices,
-- prices, settings). Enrolments created by approved orders are normal records and stay (enrolments are never hard-deleted).
-- Afterwards: delete the marked UPI-TRIAL blocks from the code (see UPI_TRIAL_CHANGES.md), delete src/upi-payment/, and run npm run db:types.
-- To keep the migration history consistent, also add a normal NEW migration that contains the same statements (never edit 20270134).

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
