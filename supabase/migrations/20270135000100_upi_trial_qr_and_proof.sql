-- UPI-TRIAL (temporary, removable), part 2. Requested by the Project Authority on 19 Dec 2026.
--   * The Super Administrator uploads the payment QR image in the admin panel and can replace it at any time.
--   * The student pays, then enters the UTR, their name, the amount paid and uploads a screenshot, and sends it for verification.
--   * The screenshot goes to a PRIVATE bucket under the student's own folder; only the student and the Super Administrator can read it.
--     The QR image lives under qr/ in the same bucket and any signed-in person can read it (students need to see it to pay).
--   * "Fees not paid": an invoice of an enrolment that was paid by an approved UPI order no longer counts as unpaid.
--     (Without this, every course with a programme fee kept an unpaid auto-drafted invoice even though it had been paid.)
-- Nothing existing is dropped. Removal: supabase/ops/remove_upi_trial.sql.

alter table public.upi_trial_settings
  add column qr_path text,
  add column qr_name text check (qr_name is null or char_length(btrim(qr_name)) between 1 and 200);

alter table public.upi_trial_orders
  add column paid_name         text check (paid_name is null or char_length(btrim(paid_name)) between 2 and 100),
  add column paid_amount_paise integer check (paid_amount_paise is null or paid_amount_paise >= 100),
  add column proof_path        text,
  add column proof_name        text check (proof_name is null or char_length(btrim(proof_name)) between 1 and 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('upi-trial', 'upi-trial', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create or replace function private.upi_trial_can_read_file(p_object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_object_name))[1] = 'qr'
      or (storage.foldername(p_object_name))[1] = (select auth.uid())::text
      or coalesce(private.has_permission('platform.administer', null), false);
$$;
revoke all on function private.upi_trial_can_read_file(text) from public, anon;
grant execute on function private.upi_trial_can_read_file(text) to authenticated;

create or replace function private.upi_trial_can_write_file(p_object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select ((storage.foldername(p_object_name))[1] = (select auth.uid())::text)
      or ((storage.foldername(p_object_name))[1] = 'qr' and coalesce(private.has_permission('platform.administer', null), false));
$$;
revoke all on function private.upi_trial_can_write_file(text) from public, anon;
grant execute on function private.upi_trial_can_write_file(text) to authenticated;

-- files are never overwritten or deleted by people (no update or delete policy)
create policy stdp_upi_trial_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'upi-trial' and private.upi_trial_can_write_file(name));
create policy stdp_upi_trial_select on storage.objects
  for select to authenticated using (bucket_id = 'upi-trial' and private.upi_trial_can_read_file(name));

-- order JSON now also carries what the student entered and where the QR is
create or replace function private.upi_trial_order_json(o public.upi_trial_orders, p_with_pay boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_set public.upi_trial_settings; v_status text; v_inv uuid;
begin
  v_status := case when o.status = 'awaiting_payment' and o.expires_at <= now() then 'expired' else o.status end;
  select id into v_inv from public.upi_trial_invoices where order_id = o.id;
  select * into v_set from public.upi_trial_settings;
  return jsonb_build_object(
    'id', o.id, 'order_ref', o.order_ref, 'status', v_status, 'programme_id', o.programme_id, 'programme_name', o.programme_name,
    'student_name', o.student_name, 'student_email', o.student_email, 'state_code', o.state_code, 'amount_paise', o.amount_paise,
    'utr', o.utr, 'attempts', o.attempts, 'attempts_left', greatest(5 - o.attempts, 0), 'reject_reason', o.reject_reason,
    'created_at', o.created_at, 'expires_at', o.expires_at, 'submitted_at', o.submitted_at, 'decided_at', o.decided_at,
    'enrolment_id', o.enrolment_id, 'invoice_id', v_inv,
    'paid_name', o.paid_name, 'paid_amount_paise', o.paid_amount_paise, 'proof_path', o.proof_path, 'proof_name', o.proof_name,
    'pay', case when p_with_pay and v_status = 'awaiting_payment'
                then jsonb_build_object('pa', v_set.upi_id, 'pn', v_set.business_name, 'qr_path', v_set.qr_path) else null end);
end;
$$;

-- Super Administrator: set or remove the QR image (the file is uploaded first, by the browser, to qr/...)
create or replace function public.set_upi_trial_qr(p_path text, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can change the payment QR' using errcode = '42501';
  end if;
  if p_path is null or left(p_path, 3) <> 'qr/' then raise exception 'The QR image must be stored under qr/' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then raise exception 'A file name is required' using errcode = '22023'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'upi-trial' and o.name = p_path) then
    raise exception 'The QR image has not been uploaded' using errcode = 'P0002';
  end if;
  update public.upi_trial_settings set qr_path = p_path, qr_name = btrim(p_name), updated_at = now(), updated_by = auth.uid();
end;
$$;

create or replace function public.clear_upi_trial_qr()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can change the payment QR' using errcode = '42501';
  end if;
  update public.upi_trial_settings set qr_path = null, qr_name = null, updated_at = now(), updated_by = auth.uid();
end;
$$;

-- starting an order now needs either the uploaded QR or a UPI ID (and a business name for the invoice is checked on approval)
create or replace function public.upi_trial_create_order(p_programme uuid, p_state_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_price public.upi_trial_prices; v_p public.profiles; v_set public.upi_trial_settings; v_row public.upi_trial_orders;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.upi_trial_enabled() then raise exception 'UPI payment is not switched on' using errcode = '55000'; end if;
  if not private.upi_trial_state_ok(p_state_code) then raise exception 'Choose your state' using errcode = '22023'; end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not coalesce(private.has_permission('learning.enrol', v_org), false) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select * into v_p from public.profiles where id = auth.uid();
  if v_p.approval_status is distinct from 'approved' then
    raise exception 'Your profile must be approved by an administrator before you can enrol' using errcode = '42501';
  end if;
  select * into v_set from public.upi_trial_settings;
  if v_set.qr_path is null and (v_set.upi_id is null or v_set.business_name is null) then
    raise exception 'UPI payment is not set up yet' using errcode = '55000';
  end if;
  select * into v_prog from public.programmes where id = p_programme;
  select * into v_price from public.upi_trial_prices where programme_id = p_programme and active;
  if v_prog.id is null or v_prog.status <> 'published' or v_price.programme_id is null then
    raise exception 'This programme cannot be bought online' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments where programme_id = p_programme and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  perform private.upi_trial_expire_stale(auth.uid());
  select * into v_row from public.upi_trial_orders
   where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
  if v_row.id is null then
    begin
      insert into public.upi_trial_orders (student_id, student_name, student_email, state_code, programme_id, programme_name, amount_paise)
      values (auth.uid(), v_p.full_name, v_p.email, p_state_code, p_programme, v_prog.name, v_price.price_paise) returning * into v_row;
    exception when unique_violation then
      select * into v_row from public.upi_trial_orders
       where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
    end;
  end if;
  return private.upi_trial_order_json(v_row, true);
end;
$$;

-- the student sends the payment for verification: UTR, name, amount, screenshot. Expected failures are RETURNED so the attempt is counted.
create or replace function public.upi_trial_submit_payment(p_order uuid, p_utr text, p_name text, p_amount_paise integer, p_proof_path text, p_proof_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_o public.upi_trial_orders; v_utr text := btrim(coalesce(p_utr, '')); v_name text := btrim(coalesce(p_name, '')); v_result text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.upi_trial_enabled() then raise exception 'UPI payment is not switched on' using errcode = '55000'; end if;
  select * into v_o from public.upi_trial_orders where id = p_order and student_id = auth.uid() for update;
  if v_o.id is null then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if v_o.status = 'awaiting_payment' and v_o.expires_at <= now() then
    update public.upi_trial_orders set status = 'expired' where id = v_o.id;
    return jsonb_build_object('ok', false, 'reason', 'expired', 'attempts_left', 0);
  end if;
  if v_o.status <> 'awaiting_payment' then
    return jsonb_build_object('ok', false, 'reason', 'not_awaiting', 'attempts_left', greatest(5 - v_o.attempts, 0));
  end if;
  if v_o.attempts >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_attempts', 'attempts_left', 0);
  end if;
  update public.upi_trial_orders set attempts = attempts + 1 where id = v_o.id returning * into v_o;
  if v_utr !~ '^[0-9]{12}$' then
    v_result := 'bad_format';
  elsif char_length(v_name) not between 2 and 100 then
    v_result := 'bad_name';
  elsif p_amount_paise is distinct from v_o.amount_paise then
    v_result := 'wrong_amount';
  elsif p_proof_path is null or left(p_proof_path, char_length(auth.uid()::text) + 1) <> auth.uid()::text || '/'
        or char_length(btrim(coalesce(p_proof_name, ''))) not between 1 and 200
        or not exists (select 1 from storage.objects o where o.bucket_id = 'upi-trial' and o.name = p_proof_path) then
    v_result := 'no_proof';
  elsif exists (select 1 from public.upi_trial_orders where utr = v_utr and id <> v_o.id) then
    v_result := 'duplicate';
  else
    begin
      update public.upi_trial_orders
         set utr = v_utr, status = 'pending_review', submitted_at = now(), paid_name = v_name, paid_amount_paise = p_amount_paise,
             proof_path = p_proof_path, proof_name = btrim(p_proof_name)
       where id = v_o.id;
      v_result := 'accepted';
    exception when unique_violation then
      v_result := 'duplicate';
    end;
  end if;
  insert into public.upi_trial_utr_attempts (order_id, utr_entered, result)
  values (v_o.id, left(v_utr, 40), case when v_result in ('accepted', 'duplicate') then v_result else 'bad_format' end);
  if v_result = 'accepted' then
    perform private.notify_org_managers(private.passport_organisation(auth.uid()), 'platform.administer', 'upi_trial.submitted',
      'UPI payment to check: ' || v_o.order_ref, '/admin/upi-orders');
    return jsonb_build_object('ok', true, 'attempts_left', greatest(5 - v_o.attempts, 0));
  end if;
  return jsonb_build_object('ok', false, 'reason', v_result, 'attempts_left', greatest(5 - v_o.attempts, 0));
end;
$$;

-- "Fees not paid": same as Phase 64, except that an invoice of an enrolment paid by an approved UPI order is settled
create or replace function public.fees_not_paid()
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
       and not exists (select 1 from public.upi_trial_orders o where o.enrolment_id = i.enrolment_id and o.status = 'paid')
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

revoke execute on function public.set_upi_trial_qr(text, text), public.clear_upi_trial_qr(),
  public.upi_trial_submit_payment(uuid, text, text, integer, text, text) from public, anon;
grant execute on function public.set_upi_trial_qr(text, text), public.clear_upi_trial_qr(),
  public.upi_trial_submit_payment(uuid, text, text, integer, text, text) to authenticated;
