-- M03 employer verification and geographical intelligence (6.9) — proposed designs PD-03.8 and PD-03.9
-- (the Project Authority's choices in chat; NOT approved numbered decisions).
--   PD-03.8 A participant ASKS a named employer organisation to confirm a passport entry; that request is the consent. An
--           employer-organisation user sees ONLY requests addressed to their organisation (entry title, issuer, dates, the
--           person's name) and marks them confirmed or disputed. A decision is recorded as an 'employer_verified' passport
--           verification (a third level next to document and institution verification). A person cannot decide their own.
--   PD-03.9 An admin report of participants, skills and certificates by country and region, from the country and region the
--           participant gave on their own profile. Counts only, never individuals; groups of fewer than 3 people are hidden.
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('passport.verify.employer', 'M03', 'Confirm employment claims', 'Confirm or dispute passport entries that participants asked your employer organisation to confirm.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values ('employer', 'passport.verify.employer'), ('super_admin', 'passport.verify.employer')) as m (role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create table public.employer_verification_requests (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles (id) on delete restrict,
  entry_id         uuid not null references public.passport_entries (id) on delete restrict,
  employer_org_id  uuid not null references public.organisations (id) on delete restrict,
  status           text not null default 'requested' check (status in ('requested', 'confirmed', 'disputed', 'withdrawn')),
  requested_at     timestamptz not null default now(),
  decided_by       uuid references auth.users (id) on delete restrict,
  decided_at       timestamptz,
  decision_note    text check (decision_note is null or char_length(decision_note) <= 1000)
);
create unique index employer_verification_open_uk on public.employer_verification_requests (entry_id, employer_org_id) where status = 'requested';
create index employer_verification_owner_idx on public.employer_verification_requests (owner_id);
create index employer_verification_entry_idx on public.employer_verification_requests (entry_id);
create index employer_verification_employer_idx on public.employer_verification_requests (employer_org_id, status);
create index employer_verification_decided_by_idx on public.employer_verification_requests (decided_by);
alter table public.employer_verification_requests enable row level security;
revoke all on public.employer_verification_requests from anon, authenticated;
grant select on public.employer_verification_requests to authenticated;
create policy employer_verification_select on public.employer_verification_requests for select to authenticated
  using (owner_id = (select auth.uid()) or private.has_permission('passport.verify.employer', employer_org_id));
create trigger employer_verification_audit after insert or update or delete on public.employer_verification_requests
  for each row execute function private.audit_row_change();

create or replace function public.request_employer_verification(p_entry_id uuid, p_employer_org uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_e public.passport_entries; v_id uuid;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_e from public.passport_entries where id = p_entry_id and owner_id = auth.uid();
  if v_e.id is null then raise exception 'Entry not found' using errcode = 'P0002'; end if;
  if v_e.status <> 'current' then raise exception 'Only a current entry can be sent for confirmation' using errcode = '23514'; end if;
  if not exists (select 1 from public.organisations o where o.id = p_employer_org and o.organisation_type = 'employer' and o.status = 'active') then
    raise exception 'That is not an active employer organisation' using errcode = '23514';
  end if;
  insert into public.employer_verification_requests (owner_id, entry_id, employer_org_id)
  values (auth.uid(), p_entry_id, p_employer_org)
  on conflict (entry_id, employer_org_id) where status = 'requested' do nothing
  returning id into v_id;
  if v_id is null then raise exception 'A request for this entry is already waiting with that employer' using errcode = '23505'; end if;
  perform private.notify_org_managers(p_employer_org, 'passport.verify.employer', 'passport.employer_request',
    'A person asked you to confirm a passport entry', '/employer/verifications');
  return v_id;
end;
$$;

create or replace function public.withdraw_employer_verification(p_request_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.employer_verification_requests set status = 'withdrawn'
   where id = p_request_id and owner_id = auth.uid() and status = 'requested';
  if not found then raise exception 'No waiting request to withdraw' using errcode = 'P0002'; end if;
end;
$$;

-- What an employer sees: only requests addressed to their organisation, and only the fields needed to decide.
create or replace function public.employer_verification_inbox()
returns table (request_id uuid, employer_org_id uuid, employer_name text, person_name text, kind text, title text,
               issuer_name text, start_date date, end_date date, requested_at timestamptz, status text, decided_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  return query
  select r.id, r.employer_org_id, o.name::text, p.full_name::text, e.kind::text, e.title, e.issuer_name, e.start_date, e.end_date,
         r.requested_at, r.status, r.decided_at, r.decision_note
  from public.employer_verification_requests r
  join public.passport_entries e on e.id = r.entry_id
  join public.profiles p on p.id = r.owner_id
  join public.organisations o on o.id = r.employer_org_id
  where r.status <> 'withdrawn' and private.has_permission('passport.verify.employer', r.employer_org_id)
  order by (r.status = 'requested') desc, r.requested_at desc
  limit 300;
end;
$$;

create or replace function public.decide_employer_verification(p_request_id uuid, p_confirm boolean, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_r public.employer_verification_requests; v_e public.passport_entries; v_org text;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_r from public.employer_verification_requests where id = p_request_id for update;
  if v_r.id is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if not private.has_permission('passport.verify.employer', v_r.employer_org_id) then
    raise exception 'Not authorised to decide for this employer' using errcode = '42501';
  end if;
  if v_r.owner_id = auth.uid() then raise exception 'You cannot confirm your own passport' using errcode = '42501'; end if;
  if v_r.status <> 'requested' then raise exception 'This request has already been decided or withdrawn' using errcode = '23514'; end if;
  if not p_confirm and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'A dispute needs a reason of at least 5 characters' using errcode = '22023';
  end if;
  select * into v_e from public.passport_entries where id = v_r.entry_id;
  if v_e.status <> 'current' then raise exception 'The entry has changed since the request was made' using errcode = '23514'; end if;
  select name into v_org from public.organisations where id = v_r.employer_org_id;
  insert into public.passport_verifications (owner_id, organisation_id, entry_id, field_name, level, outcome, note, verified_by)
  values (v_r.owner_id, v_e.organisation_id, v_r.entry_id, 'claim', 'employer_verified',
          case when p_confirm then 'verified'::public.verification_outcome else 'rejected'::public.verification_outcome end,
          nullif(btrim(p_note), ''), auth.uid());
  update public.employer_verification_requests
     set status = case when p_confirm then 'confirmed' else 'disputed' end, decided_by = auth.uid(), decided_at = now(),
         decision_note = nullif(btrim(p_note), '')
   where id = p_request_id;
  perform private.notify(v_r.owner_id, 'passport.verification',
    coalesce(v_org, 'An employer') || case when p_confirm then ' confirmed' else ' disputed' end || ' a passport entry', null, '/participant/passport');
end;
$$;

-- ------------------------------------------------------------- geography (PD-03.9)
alter table public.profiles
  add column country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  add column region text check (region is null or char_length(region) <= 100);

create or replace function public.set_my_location(p_country text, p_region text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_country is not null and upper(btrim(p_country)) !~ '^[A-Z]{2}$' then
    raise exception 'Use a two-letter country code' using errcode = '22023';
  end if;
  update public.profiles
     set country_code = nullif(upper(btrim(coalesce(p_country, ''))), ''), region = nullif(btrim(coalesce(p_region, '')), '')
   where id = auth.uid();
end;
$$;

create or replace function public.my_location()
returns table (country_code text, region text)
language sql stable security definer set search_path = '' as $$
  select p.country_code, p.region from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.geography_report()
returns table (country_code text, region text, participants integer, skills integer, certificates integer, hidden boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_orgs uuid[];
begin
  select coalesce(array_agg(o.id), '{}') into v_orgs from public.organisations o where private.has_permission('management.read', o.id);
  if cardinality(v_orgs) = 0 then raise exception 'Not authorised' using errcode = '42501'; end if;
  return query
  with people as (
    select distinct p.id, coalesce(p.country_code, '--') as cc, coalesce(p.region, 'Not stated') as rg
      from public.profiles p join public.organisation_memberships m on m.user_id = p.id and m.status = 'active' and m.organisation_id = any (v_orgs)
  ), g as (
    select pe.cc, pe.rg, count(*)::integer as n,
           (select count(*)::integer from public.passport_skills s where s.status = 'current' and s.owner_id in (select x.id from people x where x.cc = pe.cc and x.rg = pe.rg)) as sk,
           (select count(*)::integer from public.certificates c where c.status = 'issued' and c.participant_id in (select x.id from people x where x.cc = pe.cc and x.rg = pe.rg)) as ce
      from people pe group by pe.cc, pe.rg
  )
  select g.cc, g.rg, case when g.n < 3 then null else g.n end, case when g.n < 3 then null else g.sk end,
         case when g.n < 3 then null else g.ce end, g.n < 3
    from g order by g.n desc, g.cc, g.rg;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.request_employer_verification(uuid, uuid)', 'public.withdraw_employer_verification(uuid)',
    'public.employer_verification_inbox()', 'public.decide_employer_verification(uuid, boolean, text)',
    'public.set_my_location(text, text)', 'public.my_location()', 'public.geography_report()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
