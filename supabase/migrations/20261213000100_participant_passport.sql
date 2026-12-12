-- =============================================================================
-- STDP Migration 0012 — Participant profile and Digital Skill Passport
-- Phase 03 · Modules M02 / M03   (decisions 6.1–6.8; 6.9 has no approved wording)
--
--   6.1 passport entries (education, employment, qualifications, certifications,
--       achievements, learning) and skills
--   6.2 skill classification: self-declared / externally verified (Swetark-certified
--       is RESERVED for the certification module — nothing sets it yet)
--   6.4–6.5 availability with configurable reconfirmation; stale is computed and
--       never overwrites the stated status
--   6.6 employment preferences
--   6.7 field-wise verification (document / institution / employer / Swetark)
--       Employer verification stays unavailable until the Employer module exists.
--   6.8 date-wise history: entries are revised (never overwritten), verifications
--       and availability changes are append-only, preferences are audited.
-- All writes go through SECURITY DEFINER RPCs; clients have SELECT only.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Permissions
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('passport.self.manage',        'M03', 'Manage own passport',          'Maintain own passport entries, skills, availability and preferences.', false),
  ('passport.read',               'M03', 'Read organisation passports',  'Read passports of people in the organisation.', false),
  ('passport.verify.document',    'M03', 'Verify against documents',     'Record document-verified decisions on passport fields.', false),
  ('passport.verify.institution', 'M03', 'Verify as institution',        'Record institution-verified decisions for people of the organisation.', false),
  ('passport.verify.swetark',     'M03', 'Verify as Swetark',            'Record Swetark-verified decisions on passport fields.', true);

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('participant', 'passport.self.manage'), ('student', 'passport.self.manage'), ('professional', 'passport.self.manage'),
  ('organisation_admin', 'passport.read'), ('verification_officer', 'passport.read'),
  ('verification_officer', 'passport.verify.document'),
  ('organisation_admin', 'passport.verify.institution'), ('institutional_partner', 'passport.verify.institution'),
  ('super_admin', 'passport.self.manage'), ('super_admin', 'passport.read'), ('group_admin', 'passport.read'),
  ('super_admin', 'passport.verify.document'), ('group_admin', 'passport.verify.document'),
  ('super_admin', 'passport.verify.institution'), ('group_admin', 'passport.verify.institution'),
  ('super_admin', 'passport.verify.swetark'), ('group_admin', 'passport.verify.swetark')
) as m (role_code, permission_code)
join public.roles r on r.code = m.role_code
join public.permissions p on p.code = m.permission_code;

insert into public.system_settings (key, value, description, category, value_type) values
  ('passport.availability_reconfirm_days', '90'::jsonb,
   'Days after which an unconfirmed availability statement is shown as stale (decision 6.5). The stated status is kept.',
   'participant', 'integer');

-- -----------------------------------------------------------------------------
-- 2. Types
-- -----------------------------------------------------------------------------
create type public.passport_entry_kind as enum
  ('education', 'employment', 'qualification', 'certification', 'achievement', 'learning');
create type public.passport_record_status as enum ('current', 'superseded', 'withdrawn');
create type public.verification_level as enum
  ('document_verified', 'institution_verified', 'employer_verified', 'swetark_verified');
create type public.verification_outcome as enum ('verified', 'rejected');
create type public.availability_status as enum
  ('immediate', 'after_notice_period', 'open_to_opportunities', 'unavailable', 'freelance_project', 'student_internship');

-- The organisation through which a person manages their passport.
create or replace function private.passport_organisation(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.organisation_id
  from public.organisation_memberships m
  join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
  join public.role_permissions rp on rp.role_id = mr.role_id
  join public.permissions p on p.id = rp.permission_id and p.code = 'passport.self.manage'
  join public.organisations o on o.id = m.organisation_id and o.status = 'active'
  where m.user_id = p_user and m.status = 'active'
    and m.effective_from <= now() and (m.effective_to is null or m.effective_to > now())
  order by m.created_at
  limit 1;
$$;
revoke execute on function private.passport_organisation(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Passport entries (revisioned, never overwritten)
-- -----------------------------------------------------------------------------
create table public.passport_entries (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  kind            public.passport_entry_kind not null,
  title           text not null check (char_length(btrim(title)) between 2 and 200),
  issuer_name     text check (issuer_name is null or char_length(issuer_name) <= 200),
  detail          text check (detail is null or char_length(detail) <= 200),
  location        text check (location is null or char_length(location) <= 200),
  start_date      date,
  end_date        date,
  valid_until     date,
  description     text check (description is null or char_length(description) <= 2000),
  document_id     uuid references public.documents (id) on delete restrict,
  revision        integer not null default 1 check (revision >= 1),
  supersedes_id   uuid references public.passport_entries (id) on delete restrict,
  status          public.passport_record_status not null default 'current',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null,
  constraint passport_entries_dates check (end_date is null or start_date is null or end_date >= start_date)
);
create index passport_entries_owner_idx on public.passport_entries (owner_id, kind, status);
create index passport_entries_org_idx on public.passport_entries (organisation_id);
create index passport_entries_document_idx on public.passport_entries (document_id);
create index passport_entries_supersedes_idx on public.passport_entries (supersedes_id);
create index passport_entries_created_by_idx on public.passport_entries (created_by);
create index passport_entries_updated_by_idx on public.passport_entries (updated_by);
create trigger passport_entries_metadata before insert or update on public.passport_entries
  for each row execute function private.set_record_metadata();
create trigger passport_entries_audit after insert or update or delete on public.passport_entries
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- 4. Skills claimed by a participant (skills come from approved master data)
-- -----------------------------------------------------------------------------
create table public.passport_skills (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  skill_id        uuid not null references public.master_data_records (id) on delete restrict,
  note            text check (note is null or char_length(note) <= 1000),
  status          public.passport_record_status not null default 'current'
                    check (status in ('current', 'withdrawn')),
  claimed_at      timestamptz not null default now(),
  withdrawn_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create unique index passport_skills_current_uk on public.passport_skills (owner_id, skill_id) where status = 'current';
create index passport_skills_owner_idx on public.passport_skills (owner_id);
create index passport_skills_org_idx on public.passport_skills (organisation_id);
create index passport_skills_skill_idx on public.passport_skills (skill_id);
create index passport_skills_created_by_idx on public.passport_skills (created_by);
create index passport_skills_updated_by_idx on public.passport_skills (updated_by);
create trigger passport_skills_metadata before insert or update on public.passport_skills
  for each row execute function private.set_record_metadata();
create trigger passport_skills_audit after insert or update or delete on public.passport_skills
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- 5. Field-wise verification (append-only; latest row per field is current)
-- -----------------------------------------------------------------------------
create table public.passport_verifications (
  id                   bigint generated always as identity primary key,
  owner_id             uuid not null references public.profiles (id) on delete restrict,
  organisation_id      uuid not null references public.organisations (id) on delete restrict,
  entry_id             uuid references public.passport_entries (id) on delete restrict,
  skill_row_id         uuid references public.passport_skills (id) on delete restrict,
  field_name           text not null check (field_name in ('claim', 'title', 'issuer', 'dates', 'document')),
  level                public.verification_level not null,
  outcome              public.verification_outcome not null,
  evidence_document_id uuid references public.documents (id) on delete restrict,
  note                 text check (note is null or char_length(note) <= 1000),
  verified_by          uuid not null references auth.users (id) on delete restrict,
  verified_at          timestamptz not null default now(),
  constraint passport_verifications_one_subject check ((entry_id is null) <> (skill_row_id is null))
);
create index passport_verifications_entry_idx on public.passport_verifications (entry_id, field_name, id desc);
create index passport_verifications_skill_idx on public.passport_verifications (skill_row_id, field_name, id desc);
create index passport_verifications_owner_idx on public.passport_verifications (owner_id);
create index passport_verifications_org_idx on public.passport_verifications (organisation_id);
create index passport_verifications_evidence_idx on public.passport_verifications (evidence_document_id);
create index passport_verifications_verified_by_idx on public.passport_verifications (verified_by);

create or replace function private.passport_verification_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'passport_verifications is append-only' using errcode = '42501';
end;
$$;
create trigger passport_verifications_no_change before update or delete on public.passport_verifications
  for each row execute function private.passport_verification_immutable();

-- -----------------------------------------------------------------------------
-- 6. Availability (current statement + append-only history) and preferences
-- -----------------------------------------------------------------------------
create table public.participant_availability (
  owner_id        uuid primary key references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.availability_status not null,
  notice_days     integer check (notice_days is null or notice_days between 0 and 365),
  note            text check (note is null or char_length(note) <= 500),
  confirmed_at    timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index participant_availability_org_idx on public.participant_availability (organisation_id);

create table public.availability_history (
  id              bigint generated always as identity primary key,
  owner_id        uuid not null references public.profiles (id) on delete restrict,
  event           text not null check (event in ('changed', 'confirmed')),
  status          public.availability_status not null,
  notice_days     integer,
  note            text,
  recorded_at     timestamptz not null default now()
);
create index availability_history_owner_idx on public.availability_history (owner_id, recorded_at desc);
create trigger availability_history_no_change before update or delete on public.availability_history
  for each row execute function private.passport_verification_immutable();

create table public.employment_preferences (
  owner_id            uuid primary key references public.profiles (id) on delete restrict,
  organisation_id     uuid not null references public.organisations (id) on delete restrict,
  industry_ids        uuid[] not null default '{}' check (cardinality(industry_ids) <= 20),
  job_role_ids        uuid[] not null default '{}' check (cardinality(job_role_ids) <= 20),
  locations           text[] not null default '{}' check (cardinality(locations) <= 20),
  compensation_min    numeric(14, 2) check (compensation_min is null or compensation_min >= 0),
  compensation_max    numeric(14, 2) check (compensation_max is null or compensation_max >= 0),
  compensation_currency text check (compensation_currency is null or compensation_currency ~ '^[A-Z]{3}$'),
  compensation_period text check (compensation_period is null or compensation_period in ('hour', 'day', 'month', 'year')),
  employment_types    text[] not null default '{}'
                        check (employment_types <@ array['full_time', 'part_time', 'contract', 'freelance', 'internship']),
  working_modes       text[] not null default '{}' check (working_modes <@ array['on_site', 'hybrid', 'remote']),
  relocation_willing  boolean,
  joining_notice_days integer check (joining_notice_days is null or joining_notice_days between 0 and 365),
  updated_at          timestamptz not null default now(),
  updated_by          uuid references auth.users (id) on delete set null,
  constraint employment_preferences_comp check (compensation_max is null or compensation_min is null or compensation_max >= compensation_min)
);
create index employment_preferences_org_idx on public.employment_preferences (organisation_id);
create index employment_preferences_updated_by_idx on public.employment_preferences (updated_by);
create trigger employment_preferences_audit after insert or update or delete on public.employment_preferences
  for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- 7. Views (security invoker: the caller's RLS applies)
-- -----------------------------------------------------------------------------
create view public.passport_current_verifications with (security_invoker = true) as
select distinct on (entry_id, skill_row_id, field_name)
  id, owner_id, organisation_id, entry_id, skill_row_id, field_name, level, outcome,
  evidence_document_id, note, verified_by, verified_at
from public.passport_verifications
order by entry_id, skill_row_id, field_name, id desc;

-- Skill classification (6.2). 'swetark_certified' is reserved for the certification module.
create view public.passport_skills_classified with (security_invoker = true) as
select s.*,
  case when exists (
    select 1 from public.passport_current_verifications v
    where v.skill_row_id = s.id and v.field_name = 'claim' and v.outcome = 'verified'
      and v.level in ('document_verified', 'institution_verified', 'employer_verified')
  ) then 'externally_verified' else 'self_declared' end as provenance
from public.passport_skills s;

-- Settings are readable by administrators only, so the period is read through a definer helper.
create or replace function private.availability_reconfirm_days()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::integer from public.system_settings
                   where key = 'passport.availability_reconfirm_days'), 90);
$$;
revoke execute on function private.availability_reconfirm_days() from public, anon;
grant execute on function private.availability_reconfirm_days() to authenticated;

create view public.participant_availability_status with (security_invoker = true) as
select a.*,
  a.confirmed_at + make_interval(days => private.availability_reconfirm_days()) < now() as is_stale
from public.participant_availability a;

-- -----------------------------------------------------------------------------
-- 8. RPCs — participant writes
-- -----------------------------------------------------------------------------
create or replace function private.require_passport_owner()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_org uuid;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not private.has_permission('passport.self.manage', v_org) then
    raise exception 'You do not have a participant role that maintains a passport' using errcode = '42501';
  end if;
  return v_org;
end;
$$;
revoke execute on function private.require_passport_owner() from public, anon, authenticated;

create or replace function public.add_passport_entry(
  p_kind public.passport_entry_kind, p_title text, p_issuer_name text, p_detail text, p_location text,
  p_start_date date, p_end_date date, p_valid_until date, p_description text, p_document_id uuid
)
returns public.passport_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := private.require_passport_owner();
  v_row public.passport_entries;
begin
  if p_document_id is not null and not exists (
    select 1 from public.documents d where d.id = p_document_id and d.owner_id = auth.uid() and d.status = 'active'
  ) then
    raise exception 'The linked document must be one of your own active documents' using errcode = '42501';
  end if;
  insert into public.passport_entries (owner_id, organisation_id, kind, title, issuer_name, detail, location,
                                       start_date, end_date, valid_until, description, document_id)
  values (auth.uid(), v_org, p_kind, btrim(p_title), nullif(btrim(p_issuer_name), ''), nullif(btrim(p_detail), ''),
          nullif(btrim(p_location), ''), p_start_date, p_end_date, p_valid_until, nullif(btrim(p_description), ''), p_document_id)
  returning * into v_row;
  return v_row;
end;
$$;

-- A revision keeps the previous version (status 'superseded') and starts unverified.
create or replace function public.revise_passport_entry(
  p_entry_id uuid, p_title text, p_issuer_name text, p_detail text, p_location text,
  p_start_date date, p_end_date date, p_valid_until date, p_description text, p_document_id uuid
)
returns public.passport_entries
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.passport_entries;
  v_new public.passport_entries;
begin
  perform private.require_passport_owner();
  select * into v_old from public.passport_entries where id = p_entry_id for update;
  if v_old.id is null or v_old.owner_id <> auth.uid() then
    raise exception 'Entry not found' using errcode = 'P0002';
  end if;
  if v_old.status <> 'current' then
    raise exception 'Only the current version of an entry can be revised' using errcode = '23514';
  end if;
  if p_document_id is not null and not exists (
    select 1 from public.documents d where d.id = p_document_id and d.owner_id = auth.uid() and d.status = 'active'
  ) then
    raise exception 'The linked document must be one of your own active documents' using errcode = '42501';
  end if;
  update public.passport_entries set status = 'superseded' where id = p_entry_id;
  insert into public.passport_entries (owner_id, organisation_id, kind, title, issuer_name, detail, location,
                                       start_date, end_date, valid_until, description, document_id,
                                       revision, supersedes_id)
  values (v_old.owner_id, v_old.organisation_id, v_old.kind, btrim(p_title), nullif(btrim(p_issuer_name), ''),
          nullif(btrim(p_detail), ''), nullif(btrim(p_location), ''), p_start_date, p_end_date, p_valid_until,
          nullif(btrim(p_description), ''), p_document_id, v_old.revision + 1, v_old.id)
  returning * into v_new;
  return v_new;
end;
$$;

create or replace function public.withdraw_passport_entry(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_passport_owner();
  update public.passport_entries set status = 'withdrawn'
   where id = p_entry_id and owner_id = auth.uid() and status = 'current';
  if not found then
    raise exception 'Entry not found or not current' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.claim_skill(p_skill_id uuid, p_note text)
returns public.passport_skills
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := private.require_passport_owner();
  v_row public.passport_skills;
begin
  if not exists (
    select 1 from public.master_data_records r
    join public.master_data_types t on t.id = r.type_id
    where r.id = p_skill_id and t.code = 'skill' and r.status in ('approved', 'active')
  ) then
    raise exception 'Choose an approved skill from the skill catalogue' using errcode = '23514';
  end if;
  insert into public.passport_skills (owner_id, organisation_id, skill_id, note)
  values (auth.uid(), v_org, p_skill_id, nullif(btrim(p_note), ''))
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.withdraw_skill(p_skill_row_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_passport_owner();
  update public.passport_skills set status = 'withdrawn', withdrawn_at = now()
   where id = p_skill_row_id and owner_id = auth.uid() and status = 'current';
  if not found then
    raise exception 'Skill claim not found or already withdrawn' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.set_my_availability(
  p_status public.availability_status, p_notice_days integer, p_note text
)
returns public.participant_availability
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := private.require_passport_owner();
  v_row public.participant_availability;
begin
  if p_status = 'after_notice_period' and p_notice_days is null then
    raise exception 'Enter the notice period in days' using errcode = '22023';
  end if;
  insert into public.participant_availability (owner_id, organisation_id, status, notice_days, note)
  values (auth.uid(), v_org, p_status, p_notice_days, nullif(btrim(p_note), ''))
  on conflict (owner_id) do update
    set status = excluded.status, notice_days = excluded.notice_days, note = excluded.note,
        confirmed_at = now(), updated_at = now()
  returning * into v_row;
  insert into public.availability_history (owner_id, event, status, notice_days, note)
  values (auth.uid(), 'changed', v_row.status, v_row.notice_days, v_row.note);
  return v_row;
end;
$$;

create or replace function public.confirm_my_availability()
returns public.participant_availability
language plpgsql
security definer
set search_path = ''
as $$
declare v_row public.participant_availability;
begin
  perform private.require_passport_owner();
  update public.participant_availability set confirmed_at = now(), updated_at = now()
   where owner_id = auth.uid() returning * into v_row;
  if v_row.owner_id is null then
    raise exception 'State your availability first' using errcode = 'P0002';
  end if;
  insert into public.availability_history (owner_id, event, status, notice_days, note)
  values (auth.uid(), 'confirmed', v_row.status, v_row.notice_days, v_row.note);
  return v_row;
end;
$$;

create or replace function public.save_my_employment_preferences(p_prefs jsonb)
returns public.employment_preferences
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := private.require_passport_owner();
  v_ind uuid[] := coalesce(array(select jsonb_array_elements_text(p_prefs -> 'industry_ids'))::uuid[], '{}');
  v_job uuid[] := coalesce(array(select jsonb_array_elements_text(p_prefs -> 'job_role_ids'))::uuid[], '{}');
  v_row public.employment_preferences;
begin
  if exists (select 1 from unnest(v_ind) i where not exists (
        select 1 from public.master_data_records r join public.master_data_types t on t.id = r.type_id
        where r.id = i and t.code = 'industry' and r.status in ('approved', 'active'))) then
    raise exception 'Choose industries from the approved catalogue' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(v_job) i where not exists (
        select 1 from public.master_data_records r join public.master_data_types t on t.id = r.type_id
        where r.id = i and t.code = 'job_role' and r.status in ('approved', 'active'))) then
    raise exception 'Choose job roles from the approved catalogue' using errcode = '23514';
  end if;
  insert into public.employment_preferences as e (
    owner_id, organisation_id, industry_ids, job_role_ids, locations, compensation_min, compensation_max,
    compensation_currency, compensation_period, employment_types, working_modes, relocation_willing,
    joining_notice_days, updated_by)
  values (
    auth.uid(), v_org, v_ind, v_job,
    coalesce(array(select jsonb_array_elements_text(p_prefs -> 'locations')), '{}'),
    nullif(p_prefs ->> 'compensation_min', '')::numeric, nullif(p_prefs ->> 'compensation_max', '')::numeric,
    nullif(upper(p_prefs ->> 'compensation_currency'), ''), nullif(p_prefs ->> 'compensation_period', ''),
    coalesce(array(select jsonb_array_elements_text(p_prefs -> 'employment_types')), '{}'),
    coalesce(array(select jsonb_array_elements_text(p_prefs -> 'working_modes')), '{}'),
    nullif(p_prefs ->> 'relocation_willing', '')::boolean, nullif(p_prefs ->> 'joining_notice_days', '')::integer,
    auth.uid())
  on conflict (owner_id) do update set
    industry_ids = excluded.industry_ids, job_role_ids = excluded.job_role_ids, locations = excluded.locations,
    compensation_min = excluded.compensation_min, compensation_max = excluded.compensation_max,
    compensation_currency = excluded.compensation_currency, compensation_period = excluded.compensation_period,
    employment_types = excluded.employment_types, working_modes = excluded.working_modes,
    relocation_willing = excluded.relocation_willing, joining_notice_days = excluded.joining_notice_days,
    updated_at = now(), updated_by = auth.uid()
  returning * into v_row;
  return v_row;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. RPC — verification (never by the person themselves)
-- -----------------------------------------------------------------------------
create or replace function public.record_passport_verification(
  p_entry_id uuid, p_skill_row_id uuid, p_field text, p_level public.verification_level,
  p_outcome public.verification_outcome, p_note text
)
returns public.passport_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_org uuid;
  v_doc uuid;
  v_status public.passport_record_status;
  v_perm text;
  v_row public.passport_verifications;
begin
  if v_uid is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if (p_entry_id is null) = (p_skill_row_id is null) then
    raise exception 'Choose exactly one entry or skill' using errcode = '22023';
  end if;
  if p_level = 'employer_verified' then
    raise exception 'Employer verification is not available until the Employer module exists' using errcode = '23514';
  end if;
  if p_entry_id is not null then
    select owner_id, organisation_id, document_id, status into v_owner, v_org, v_doc, v_status
      from public.passport_entries where id = p_entry_id;
    if p_field not in ('claim', 'title', 'issuer', 'dates', 'document') then
      raise exception 'Unknown field' using errcode = '22023';
    end if;
  else
    select owner_id, organisation_id, status into v_owner, v_org, v_status
      from public.passport_skills where id = p_skill_row_id;
    if p_field <> 'claim' then
      raise exception 'A skill is verified as a whole (field "claim")' using errcode = '22023';
    end if;
  end if;
  if v_owner is null then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if v_status <> 'current' then
    raise exception 'Only current records can be verified' using errcode = '23514';
  end if;
  if v_owner = v_uid then
    raise exception 'You cannot verify your own passport' using errcode = '42501';
  end if;
  v_perm := case p_level
    when 'document_verified' then 'passport.verify.document'
    when 'institution_verified' then 'passport.verify.institution'
    else 'passport.verify.swetark' end;
  if not private.has_permission(v_perm, v_org) then
    raise exception 'Not authorised to record this kind of verification' using errcode = '42501';
  end if;
  if p_level = 'document_verified' and p_outcome = 'verified' and p_entry_id is not null and v_doc is null then
    raise exception 'Document verification needs a document linked to the entry' using errcode = '23514';
  end if;
  if p_level = 'document_verified' and p_outcome = 'verified' and p_entry_id is not null and not exists (
       select 1 from public.documents d where d.id = v_doc and d.verification_status = 'verified') then
    raise exception 'The linked document must be verified first' using errcode = '23514';
  end if;
  if p_outcome = 'rejected' and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'A rejection needs a reason of at least 5 characters' using errcode = '22023';
  end if;
  insert into public.passport_verifications (owner_id, organisation_id, entry_id, skill_row_id, field_name, level,
                                             outcome, evidence_document_id, note, verified_by)
  values (v_owner, v_org, p_entry_id, p_skill_row_id, p_field, p_level, p_outcome,
          case when p_level = 'document_verified' then v_doc end, nullif(btrim(p_note), ''), v_uid)
  returning * into v_row;
  perform private.notify(v_owner, 'passport.verification',
    'A passport item was ' || p_outcome::text || ' (' || replace(p_level::text, '_', ' ') || ')', null, '/participant/passport');
  return v_row;
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. Privileges and RLS
-- -----------------------------------------------------------------------------
revoke all on public.passport_entries, public.passport_skills, public.passport_verifications,
  public.participant_availability, public.availability_history, public.employment_preferences
  from anon, authenticated;
grant select on public.passport_entries, public.passport_skills, public.passport_verifications,
  public.participant_availability, public.availability_history, public.employment_preferences to authenticated;
revoke all on public.passport_current_verifications, public.passport_skills_classified,
  public.participant_availability_status from anon, authenticated;
grant select on public.passport_current_verifications, public.passport_skills_classified,
  public.participant_availability_status to authenticated;

alter table public.passport_entries         enable row level security;
alter table public.passport_skills          enable row level security;
alter table public.passport_verifications   enable row level security;
alter table public.participant_availability enable row level security;
alter table public.availability_history     enable row level security;
alter table public.employment_preferences   enable row level security;

create policy passport_entries_select on public.passport_entries for select to authenticated
  using ((owner_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('passport.read', organisation_id));
create policy passport_skills_select on public.passport_skills for select to authenticated
  using ((owner_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('passport.read', organisation_id));
create policy passport_verifications_select on public.passport_verifications for select to authenticated
  using ((owner_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('passport.read', organisation_id));
create policy participant_availability_select on public.participant_availability for select to authenticated
  using ((owner_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('passport.read', organisation_id));
create policy availability_history_select on public.availability_history for select to authenticated
  using (owner_id = (select auth.uid())
         or exists (select 1 from public.participant_availability a
                    where a.owner_id = availability_history.owner_id
                      and private.has_permission('passport.read', a.organisation_id)));
create policy employment_preferences_select on public.employment_preferences for select to authenticated
  using ((owner_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('passport.read', organisation_id));

do $$
declare f text;
begin
  for f in select unnest(array[
    'public.add_passport_entry(public.passport_entry_kind, text, text, text, text, date, date, date, text, uuid)',
    'public.revise_passport_entry(uuid, text, text, text, text, date, date, date, text, uuid)',
    'public.withdraw_passport_entry(uuid)', 'public.claim_skill(uuid, text)', 'public.withdraw_skill(uuid)',
    'public.set_my_availability(public.availability_status, integer, text)',
    'public.confirm_my_availability()', 'public.save_my_employment_preferences(jsonb)',
    'public.record_passport_verification(uuid, uuid, text, public.verification_level, public.verification_outcome, text)'
  ]) loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
