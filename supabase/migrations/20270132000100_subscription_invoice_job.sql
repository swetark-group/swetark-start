-- Phase 77 — proposed design PD-13.14 (automatic draft invoices for subscriptions, a background job).
-- Requested through the Project Authority's "next" on 18 Dec 2026, after Phase 73 left automatic recurring invoices to the
-- background jobs. READ THIS FIRST: the job only ever makes DRAFT invoices; it never issues, sends or collects anything.
--   * Each subscription is switched to automatic by hand (with a number of days to pay). Nothing is automatic by default.
--   * The daily job (switch "subscription_invoices", starts OFF) drafts one invoice for each billing period that STARTS on or after
--     the day the subscription was switched to automatic, once per period (the same guard as the manual button). Earlier periods
--     are never back-filled: raise those by hand.
--   * The draft is made as the person who switched the subscription to automatic, who must still hold the finance permission for
--     the organisation; if not, no draft is made and the subscription shows why. A person still has to issue each draft.
--   * Due date = the later of the period start and the run day, plus the number of days to pay.

alter table public.background_jobs drop constraint background_jobs_job_key_check;
alter table public.background_jobs add constraint background_jobs_job_key_check
  check (job_key in ('student_id_card_cleanup', 'student_status_expiry_notice', 'scheduled_exports', 'session_reminders', 'subscription_invoices'));
insert into public.background_jobs (job_key, description) values
  ('subscription_invoices', 'Draft (never issue) the invoice for each new billing period of subscriptions that were switched to automatic.');

alter table public.subscriptions
  add column auto_invoice boolean not null default false,
  add column auto_due_days smallint check (auto_due_days is null or auto_due_days between 0 and 120),
  add column auto_from date,
  add column auto_by uuid references auth.users (id) on delete set null,
  add column auto_last_status text check (auto_last_status is null or auto_last_status in ('ok', 'error')),
  add column auto_last_message text check (auto_last_message is null or char_length(auto_last_message) <= 300),
  add check (not auto_invoice or (auto_due_days is not null and auto_from is not null and auto_by is not null));
create index subscriptions_auto_by_idx on public.subscriptions (auto_by);

create or replace function public.set_subscription_auto_invoice(p_subscription uuid, p_enabled boolean, p_due_days integer)
returns public.subscriptions
language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions;
begin
  select * into v_s from public.subscriptions where id = p_subscription for update;
  if v_s.id is null then raise exception 'Subscription not found' using errcode = 'P0002'; end if;
  if not coalesce(private.has_permission('commercial.manage', v_s.organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  if p_enabled then
    if v_s.status <> 'active' then raise exception 'This subscription is cancelled' using errcode = '23514'; end if;
    if p_due_days is null or p_due_days not between 0 and 120 then raise exception 'Days to pay must be from 0 to 120' using errcode = '22023'; end if;
    update public.subscriptions
       set auto_invoice = true, auto_due_days = p_due_days, auto_by = auth.uid(),
           auto_from = case when v_s.auto_invoice then v_s.auto_from else current_date end,
           auto_last_status = null, auto_last_message = null
     where id = p_subscription returning * into v_s;
  else
    update public.subscriptions set auto_invoice = false where id = p_subscription returning * into v_s;
  end if;
  return v_s;
end;
$$;

-- periods that started on or after the switch-on day and have no invoice yet (no permission check: internal)
create or replace function private.subscription_pending_periods(p_subscription uuid)
returns table (period_start date, period_end date)
language plpgsql stable security definer set search_path = '' as $$
declare v_s public.subscriptions; v_start date; v_n integer := 0; v_stop date;
begin
  select * into v_s from public.subscriptions where id = p_subscription;
  if v_s.id is null or not v_s.auto_invoice or v_s.status <> 'active' then return; end if;
  v_stop := least(current_date, coalesce(v_s.ends_on, current_date));
  v_start := v_s.starts_on;
  while v_start <= v_stop and v_n < 600 loop
    if v_start >= v_s.auto_from and not exists (select 1 from public.subscription_invoices si where si.subscription_id = v_s.id and si.period_start = v_start) then
      period_start := v_start;
      period_end := least((v_start + make_interval(months => v_s.period_months))::date - 1, coalesce(v_s.ends_on, '9999-12-31'::date));
      return next;
    end if;
    v_start := (v_start + make_interval(months => v_s.period_months))::date;
    v_n := v_n + 1;
  end loop;
end;
$$;
revoke execute on function private.subscription_pending_periods(uuid) from public, anon, authenticated;

-- how many drafts the next run would make (shown before the job is switched on)
create or replace function public.subscription_invoices_due_count()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('automation.run', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return (select count(*)::integer from public.subscriptions s, lateral private.subscription_pending_periods(s.id) p
           where s.auto_invoice and s.status = 'active');
end;
$$;

-- the daily job (service role only): drafts the invoices, each as the person who switched the subscription to automatic
create or replace function public.subscription_invoices_run_due()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; v_made integer := 0; v_failed integer := 0; v_total integer := 0; v_sub_failed boolean;
begin
  for r in select s.id, s.auto_by, s.auto_due_days from public.subscriptions s
            where s.auto_invoice and s.status = 'active' order by s.created_at
  loop
    v_sub_failed := false;
    perform set_config('request.jwt.claim.sub', coalesce(r.auto_by::text, ''), true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', r.auto_by, 'role', 'authenticated')::text, true);
    declare p record; v_n integer := 0;
    begin
      for p in select * from private.subscription_pending_periods(r.id) order by period_start loop
        exit when v_total >= 200;
        begin
          perform public.create_subscription_invoice(r.id, p.period_start, greatest(p.period_start, current_date) + r.auto_due_days);
          v_made := v_made + 1; v_total := v_total + 1; v_n := v_n + 1;
        exception when others then
          v_failed := v_failed + 1; v_sub_failed := true;
          update public.subscriptions set auto_last_status = 'error', auto_last_message = left(sqlerrm, 300) where id = r.id;
          exit;
        end;
      end loop;
      if v_n > 0 and not v_sub_failed then
        update public.subscriptions set auto_last_status = 'ok', auto_last_message = 'Drafted ' || v_n || ' invoice' || case when v_n = 1 then '' else 's' end || '.' where id = r.id;
      end if;
    end;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  return jsonb_build_object('made', v_made, 'failed', v_failed);
end;
$$;

revoke execute on function public.set_subscription_auto_invoice(uuid, boolean, integer), public.subscription_invoices_due_count() from public, anon;
grant execute on function public.set_subscription_auto_invoice(uuid, boolean, integer), public.subscription_invoices_due_count() to authenticated;
revoke execute on function public.subscription_invoices_run_due() from public, anon, authenticated;
grant execute on function public.subscription_invoices_run_due() to service_role;
