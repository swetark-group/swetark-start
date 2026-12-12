-- =============================================================================
-- STDP Migration 0018 — Employer and opportunities (M12), Phase 09
-- PROPOSED DESIGN PD-12.x (Project Authority instruction of 12 Dec 2026), building on decisions 6.4–6.6
-- (availability, reconfirmation, employment preferences) already implemented in the passport.
--   PD-12.1 employer organisations post opportunities (role, work mode, skills required)
--   PD-12.2 an employer sees a participant ONLY when the participant has consented to that employer
--           (explicitly, or by applying); consent is withdrawable and its history is kept
--   PD-12.3 an employer sees counts and levels for the skills THEIR opportunity requires - never documents,
--           preferences, contact details or the rest of the passport
--   PD-12.4 participants who are unavailable are not shown; stale availability is flagged
--   PD-12.5 applications move applied → shortlisted → offered → placed (or rejected / withdrawn)
--   Employer-level verification of passport claims (6.3) is NOT built: it needs a Project Authority rule on how
--   an employer in another organisation may verify a person's claim.
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('employment.apply',      'M12', 'Apply and consent',       'Apply to opportunities and manage consent to share a passport summary with employers.', false),
  ('opportunities.manage',  'M12', 'Manage opportunities',    'Post and close opportunities and decide applications for the employer organisation.', false),
  ('talent.search',         'M12', 'Search consented talent', 'See consented, available candidates matched to the employer''s own opportunities.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','employment.apply'), ('participant','employment.apply'), ('student','employment.apply'), ('professional','employment.apply'),
  ('super_admin','opportunities.manage'), ('employer','opportunities.manage'), ('recruiter','opportunities.manage'),
  ('super_admin','talent.search'), ('employer','talent.search'), ('recruiter','talent.search')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create type public.opportunity_status as enum ('draft', 'open', 'closed');
create type public.application_status as enum ('applied', 'shortlisted', 'offered', 'placed', 'rejected', 'withdrawn');

create table public.opportunities (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  title           text not null check (char_length(btrim(title)) between 2 and 200),
  description     text check (description is null or char_length(description) <= 4000),
  job_role_id     uuid references public.master_data_records (id) on delete restrict,
  employment_type text not null default 'full_time' check (employment_type in ('full_time', 'part_time', 'contract', 'freelance', 'internship')),
  working_mode    text not null default 'on_site' check (working_mode in ('on_site', 'hybrid', 'remote')),
  location        text check (location is null or char_length(location) <= 200),
  status          public.opportunity_status not null default 'draft',
  closes_on       date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create index opportunities_org_idx on public.opportunities (organisation_id, status);
create index opportunities_role_idx on public.opportunities (job_role_id);
create index opportunities_created_by_idx on public.opportunities (created_by);
create index opportunities_updated_by_idx on public.opportunities (updated_by);

create table public.opportunity_skills (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete restrict,
  skill_id       uuid not null references public.master_data_records (id) on delete restrict,
  required_level smallint not null check (required_level between 1 and 5),
  status         public.record_status not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null
);
create unique index opportunity_skills_uk on public.opportunity_skills (opportunity_id, skill_id) where status = 'active';
create index opportunity_skills_opp_idx on public.opportunity_skills (opportunity_id);
create index opportunity_skills_skill_idx on public.opportunity_skills (skill_id);
create index opportunity_skills_created_by_idx on public.opportunity_skills (created_by);
create index opportunity_skills_updated_by_idx on public.opportunity_skills (updated_by);

create or replace function private.enforce_opportunity_refs() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.organisations o where o.id = new.organisation_id and o.organisation_type = 'employer') then
    raise exception 'Opportunities can only be posted by an employer organisation' using errcode = '23514';
  end if;
  if new.job_role_id is not null then
    perform private.assert_approved_master(new.job_role_id, 'job_role');
  end if;
  return new;
end;
$$;
create trigger opportunities_refs before insert or update on public.opportunities
  for each row execute function private.enforce_opportunity_refs();
create or replace function private.enforce_opportunity_skill_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.skill_id, 'skill');
  return new;
end;
$$;
create trigger opportunity_skills_refs before insert or update on public.opportunity_skills
  for each row execute function private.enforce_opportunity_skill_refs();

create table public.talent_consents (
  id               uuid primary key default gen_random_uuid(),
  participant_id   uuid not null references public.profiles (id) on delete restrict,
  employer_org_id  uuid not null references public.organisations (id) on delete restrict,
  status           text not null default 'active' check (status in ('active', 'withdrawn')),
  source           text not null default 'explicit' check (source in ('explicit', 'application')),
  granted_at       timestamptz not null default now(),
  withdrawn_at     timestamptz
);
create unique index talent_consents_active_uk on public.talent_consents (participant_id, employer_org_id) where status = 'active';
create index talent_consents_participant_idx on public.talent_consents (participant_id);
create index talent_consents_employer_idx on public.talent_consents (employer_org_id);

create table public.applications (
  id              uuid primary key default gen_random_uuid(),
  opportunity_id  uuid not null references public.opportunities (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.application_status not null default 'applied',
  applied_at      timestamptz not null default now(),
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_note   text check (decision_note is null or char_length(decision_note) <= 500)
);
create unique index applications_open_uk on public.applications (opportunity_id, participant_id) where status in ('applied', 'shortlisted', 'offered', 'placed');
create index applications_opp_idx on public.applications (opportunity_id);
create index applications_participant_idx on public.applications (participant_id);
create index applications_org_idx on public.applications (organisation_id);
create index applications_decided_by_idx on public.applications (decided_by);

create trigger opportunities_metadata before insert or update on public.opportunities for each row execute function private.set_record_metadata();
create trigger opportunities_audit after insert or update or delete on public.opportunities for each row execute function private.audit_row_change();
create trigger opportunity_skills_metadata before insert or update on public.opportunity_skills for each row execute function private.set_record_metadata();
create trigger opportunity_skills_audit after insert or update or delete on public.opportunity_skills for each row execute function private.audit_row_change();
create trigger talent_consents_audit after insert or update or delete on public.talent_consents for each row execute function private.audit_row_change();
create trigger applications_audit after insert or update or delete on public.applications for each row execute function private.audit_row_change();

revoke all on public.opportunities, public.opportunity_skills, public.talent_consents, public.applications from anon, authenticated;
grant select on public.opportunities, public.opportunity_skills, public.talent_consents, public.applications to authenticated;
alter table public.opportunities enable row level security;
alter table public.opportunity_skills enable row level security;
alter table public.talent_consents enable row level security;
alter table public.applications enable row level security;

create policy opportunities_select on public.opportunities for select to authenticated
  using ((status = 'open' and (closes_on is null or closes_on >= current_date))
         or private.has_permission('opportunities.manage', organisation_id));
create policy opportunities_insert on public.opportunities for insert to authenticated
  with check (private.has_permission('opportunities.manage', organisation_id));
create policy opportunities_update on public.opportunities for update to authenticated
  using (private.has_permission('opportunities.manage', organisation_id))
  with check (private.has_permission('opportunities.manage', organisation_id));
grant insert (organisation_id, title, description, job_role_id, employment_type, working_mode, location, closes_on) on public.opportunities to authenticated;
grant update (title, description, job_role_id, employment_type, working_mode, location, status, closes_on) on public.opportunities to authenticated;

create policy opportunity_skills_select on public.opportunity_skills for select to authenticated
  using (exists (select 1 from public.opportunities o where o.id = opportunity_id));
create policy opportunity_skills_insert on public.opportunity_skills for insert to authenticated
  with check (exists (select 1 from public.opportunities o where o.id = opportunity_id and private.has_permission('opportunities.manage', o.organisation_id)));
create policy opportunity_skills_update on public.opportunity_skills for update to authenticated
  using (exists (select 1 from public.opportunities o where o.id = opportunity_id and private.has_permission('opportunities.manage', o.organisation_id)))
  with check (exists (select 1 from public.opportunities o where o.id = opportunity_id and private.has_permission('opportunities.manage', o.organisation_id)));
grant insert (opportunity_id, skill_id, required_level) on public.opportunity_skills to authenticated;
grant update (required_level, status) on public.opportunity_skills to authenticated;

create policy talent_consents_select on public.talent_consents for select to authenticated
  using (participant_id = (select auth.uid()) and private.current_account_active());
create policy applications_select on public.applications for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('opportunities.manage', organisation_id));

-- ------------------------------------------------------------- RPCs
create or replace function public.grant_talent_consent(p_employer_org uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.current_account_active() or not private.has_permission('employment.apply', private.passport_organisation(auth.uid())) then
    raise exception 'You cannot manage employer consent' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organisations where id = p_employer_org and organisation_type = 'employer' and status = 'active') then
    raise exception 'That is not an active employer organisation' using errcode = '23514';
  end if;
  insert into public.talent_consents (participant_id, employer_org_id) values (auth.uid(), p_employer_org)
  on conflict (participant_id, employer_org_id) where status = 'active' do nothing;
end;
$$;

create or replace function public.withdraw_talent_consent(p_employer_org uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.talent_consents set status = 'withdrawn', withdrawn_at = now()
   where participant_id = auth.uid() and employer_org_id = p_employer_org and status = 'active';
  if not found then raise exception 'No active consent for that employer' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.list_employers()
returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name::text from public.organisations o
  where auth.uid() is not null and o.organisation_type = 'employer' and o.status = 'active' order by o.name;
$$;

create or replace function public.apply_to_opportunity(p_opportunity_id uuid)
returns public.applications
language plpgsql security definer set search_path = '' as $$
declare v_o public.opportunities; v_row public.applications; v_org uuid;
begin
  v_org := private.passport_organisation(auth.uid());
  if auth.uid() is null or not private.current_account_active() or v_org is null or not private.has_permission('employment.apply', v_org) then
    raise exception 'You cannot apply to opportunities' using errcode = '42501';
  end if;
  select * into v_o from public.opportunities where id = p_opportunity_id;
  if v_o.id is null or v_o.status <> 'open' or (v_o.closes_on is not null and v_o.closes_on < current_date) then
    raise exception 'This opportunity is not open' using errcode = '23514';
  end if;
  insert into public.applications (opportunity_id, participant_id, organisation_id) values (p_opportunity_id, auth.uid(), v_o.organisation_id)
  returning * into v_row;
  -- applying shares the passport summary with this employer, as the screen states
  insert into public.talent_consents (participant_id, employer_org_id, source) values (auth.uid(), v_o.organisation_id, 'application')
  on conflict (participant_id, employer_org_id) where status = 'active' do nothing;
  perform private.notify_org_managers(v_o.organisation_id, 'opportunities.manage', 'application.received', 'New application: ' || v_o.title, '/employer/opportunities');
  return v_row;
end;
$$;

create or replace function public.withdraw_application(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.applications set status = 'withdrawn', decided_at = now()
   where id = p_application_id and participant_id = auth.uid() and status in ('applied', 'shortlisted', 'offered');
  if not found then raise exception 'Application not found or cannot be withdrawn' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.decide_application(p_application_id uuid, p_status public.application_status, p_note text)
returns public.applications
language plpgsql security definer set search_path = '' as $$
declare v_a public.applications; v_title text;
begin
  select * into v_a from public.applications where id = p_application_id for update;
  if v_a.id is null then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if not private.has_permission('opportunities.manage', v_a.organisation_id) then
    raise exception 'Not authorised to decide applications' using errcode = '42501';
  end if;
  if v_a.participant_id = auth.uid() then
    raise exception 'You cannot decide your own application' using errcode = '42501';
  end if;
  if not ((v_a.status = 'applied' and p_status in ('shortlisted', 'rejected'))
       or (v_a.status = 'shortlisted' and p_status in ('offered', 'rejected'))
       or (v_a.status = 'offered' and p_status in ('placed', 'rejected'))) then
    raise exception 'An application cannot move from % to %', v_a.status, p_status using errcode = '23514';
  end if;
  if p_status = 'rejected' and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'A rejection needs a reason of at least 5 characters' using errcode = '22023';
  end if;
  update public.applications set status = p_status, decided_by = auth.uid(), decided_at = now(), decision_note = nullif(btrim(p_note), '')
   where id = p_application_id returning * into v_a;
  select title into v_title from public.opportunities where id = v_a.opportunity_id;
  perform private.notify(v_a.participant_id, 'application.decided', 'Your application "' || v_title || '" is now ' || p_status::text, nullif(btrim(p_note), ''), '/participant/opportunities');
  return v_a;
end;
$$;

-- Consented, available candidates, matched on the employer's OWN opportunity skills only.
create or replace function public.talent_candidates(p_opportunity_id uuid)
returns table (
  participant_id uuid, full_name text, availability text, availability_stale boolean,
  skills_required integer, skills_met integer, skills_verified integer, match_percent integer
)
language plpgsql stable security definer set search_path = '' as $$
declare v_o public.opportunities;
begin
  select * into v_o from public.opportunities where id = p_opportunity_id;
  if v_o.id is null or not private.has_permission('talent.search', v_o.organisation_id) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  with req as (
    select s.skill_id, s.required_level from public.opportunity_skills s
    where s.opportunity_id = p_opportunity_id and s.status = 'active'
  ), cand as (
    select c.participant_id as pid from public.talent_consents c
    where c.employer_org_id = v_o.organisation_id and c.status = 'active'
  ), lvl as (
    select cand.pid, r.skill_id, r.required_level,
      coalesce((select max(s.claimed_level) from public.passport_skills_classified s
                 where s.owner_id = cand.pid and s.skill_id = r.skill_id and s.status = 'current'), 0) as claimed,
      coalesce((select k.level from private.valid_certified_skills(cand.pid) k where k.skill_id = r.skill_id), 0) as certified,
      exists (select 1 from public.passport_skills_classified s
               where s.owner_id = cand.pid and s.skill_id = r.skill_id and s.status = 'current'
                 and s.provenance in ('externally_verified', 'swetark_certified')) as ext_verified
    from cand cross join req r
  ), agg as (
    select l.pid,
      count(*)::integer as n_req,
      (count(*) filter (where greatest(l.claimed, l.certified) >= l.required_level))::integer as n_met,
      (count(*) filter (where l.certified >= l.required_level or (l.ext_verified and l.claimed >= l.required_level)))::integer as n_ver
    from lvl l group by l.pid
  )
  select p.id, p.full_name::text, a.status::text, coalesce(a.is_stale, true),
         (select count(*)::integer from req),
         coalesce(g.n_met, 0), coalesce(g.n_ver, 0),
         case when (select count(*) from req) = 0 then 0 else round(100.0 * coalesce(g.n_met, 0) / (select count(*) from req))::integer end
  from cand
  join public.profiles p on p.id = cand.pid and p.account_status = 'active'
  join public.participant_availability_status a on a.owner_id = p.id and a.status <> 'unavailable'
  left join agg g on g.pid = cand.pid
  order by 8 desc, 7 desc, p.full_name;
end;
$$;

-- Detail for ONE consented candidate: only the skills the employer's own opportunity requires.
create or replace function public.candidate_match_detail(p_opportunity_id uuid, p_participant_id uuid)
returns table (skill_name text, required_level smallint, candidate_level smallint, provenance text)
language plpgsql stable security definer set search_path = '' as $$
declare v_o public.opportunities;
begin
  select * into v_o from public.opportunities where id = p_opportunity_id;
  if v_o.id is null or not private.has_permission('talent.search', v_o.organisation_id) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if not exists (select 1 from public.talent_consents c where c.participant_id = p_participant_id and c.employer_org_id = v_o.organisation_id and c.status = 'active') then
    raise exception 'The participant has not consented to share with this employer' using errcode = '42501';
  end if;
  return query
  select m.name::text, r.required_level,
         nullif(greatest(coalesce(s.claimed_level, 0), coalesce(k.level, 0)), 0)::smallint,
         case when k.level >= r.required_level then 'swetark_certified' else s.provenance::text end
  from public.opportunity_skills r
  join public.master_data_records m on m.id = r.skill_id
  left join public.passport_skills_classified s on s.owner_id = p_participant_id and s.skill_id = r.skill_id and s.status = 'current'
  left join private.valid_certified_skills(p_participant_id) k on k.skill_id = r.skill_id
  where r.opportunity_id = p_opportunity_id and r.status = 'active'
  order by m.name;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.grant_talent_consent(uuid)', 'public.withdraw_talent_consent(uuid)', 'public.list_employers()',
    'public.apply_to_opportunity(uuid)', 'public.withdraw_application(uuid)', 'public.decide_application(uuid, public.application_status, text)',
    'public.talent_candidates(uuid)', 'public.candidate_match_detail(uuid, uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
