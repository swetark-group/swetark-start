-- Fix: the hosted database refuses an UPDATE without a WHERE clause ("UPDATE requires a WHERE clause", the safeupdate rule).
-- Five switch/settings functions updated their single settings row without one, so every save in Admin > UPI payments and the
-- online-payments switch failed. Same logic as before, each now says "where id" (the settings tables hold one row whose id is true).
-- Nothing else changes.

create or replace function public.set_upi_trial_enabled(p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can switch the UPI trial' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  update public.upi_trial_settings set enabled = p_enabled, updated_at = now(), updated_by = auth.uid() where id;
end;
$$;

create or replace function public.set_upi_trial_settings(p_upi_id text, p_business_name text, p_gstin text, p_address text, p_state_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can change the UPI trial settings' using errcode = '42501';
  end if;
  if not private.upi_trial_state_ok(p_state_code) then raise exception 'Choose a valid state' using errcode = '22023'; end if;
  if p_gstin is not null and left(p_gstin, 2) <> p_state_code and p_state_code <> '97' then
    raise exception 'The first two digits of the GSTIN must match the state' using errcode = '22023';
  end if;
  update public.upi_trial_settings
     set upi_id = nullif(btrim(p_upi_id), ''), business_name = nullif(btrim(p_business_name), ''), gstin = nullif(upper(btrim(p_gstin)), ''),
         supplier_address = nullif(btrim(p_address), ''), supplier_state_code = p_state_code, updated_at = now(), updated_by = auth.uid()
   where id;
exception when check_violation then
  raise exception 'Check the UPI ID, business name, GSTIN and address' using errcode = '22023';
end;
$$;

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
  update public.upi_trial_settings set qr_path = p_path, qr_name = btrim(p_name), updated_at = now(), updated_by = auth.uid() where id;
end;
$$;

create or replace function public.clear_upi_trial_qr()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can change the payment QR' using errcode = '42501';
  end if;
  update public.upi_trial_settings set qr_path = null, qr_name = null, updated_at = now(), updated_by = auth.uid() where id;
end;
$$;

create or replace function public.set_online_payments_enabled(p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can switch online payments' using errcode = '42501';
  end if;
  if p_enabled is null then raise exception 'Choose on or off' using errcode = '22023'; end if;
  update public.online_payment_settings set enabled = p_enabled, updated_at = now(), updated_by = auth.uid() where id;
end;
$$;
