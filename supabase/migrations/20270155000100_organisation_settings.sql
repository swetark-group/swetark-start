-- Phase 82 — proposed design PD-01.11 (organisation settings for the Organisation Administrator).
-- Requested by the Project Authority on 24 Dec 2026: "complete all settings ... related to each role".
--   * New permission admin.organisation.settings (not privileged), held by Super Administrator, Group Administrator and
--     Organisation Administrator. A person can change only organisations where they hold it (a platform role covers all).
--   * Four optional contact columns on organisations (contact e-mail, phone, website, address).
--   * One function updates the display name, legal name, country and the contact columns. The organisation code, type,
--     parent and status are NOT changed here (the code is permanent; status keeps its own controls). Changes are audited
--     by the existing audit trigger on organisations.

insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('admin.organisation.settings', 'M01', 'Edit organisation settings', 'Change an organisation''s display name, legal name, country and contact details.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
  from (values ('super_admin'), ('group_admin'), ('organisation_admin')) as m(role_code)
  join public.roles r on r.code = m.role_code
  join public.permissions p on p.code = 'admin.organisation.settings';

alter table public.organisations
  add column contact_email text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 200),
  add column contact_phone text check (contact_phone is null or char_length(contact_phone) between 5 and 30),
  add column website       text check (website is null or website ~ '^https?://[^\s]+$' and char_length(website) <= 300),
  add column address       text check (address is null or char_length(address) <= 500);

create or replace function public.update_organisation_details(
  p_organisation_id uuid, p_name text, p_legal_name text, p_country_code text,
  p_contact_email text, p_contact_phone text, p_website text, p_address text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_organisation_id is null or not coalesce(private.has_permission('admin.organisation.settings', p_organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'The organisation name needs at least 2 characters' using errcode = '22023';
  end if;
  update public.organisations o set
    name          = left(btrim(p_name), 200),
    legal_name    = nullif(left(btrim(coalesce(p_legal_name, '')), 300), ''),
    country_code  = nullif(upper(btrim(coalesce(p_country_code, ''))), ''),
    contact_email = nullif(btrim(coalesce(p_contact_email, '')), ''),
    contact_phone = nullif(btrim(coalesce(p_contact_phone, '')), ''),
    website       = nullif(btrim(coalesce(p_website, '')), ''),
    address       = nullif(left(btrim(coalesce(p_address, '')), 500), '')
   where o.id = p_organisation_id;
end;
$$;
revoke execute on function public.update_organisation_details(uuid, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.update_organisation_details(uuid, text, text, text, text, text, text, text) to authenticated;
