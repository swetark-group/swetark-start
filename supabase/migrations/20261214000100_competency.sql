-- =============================================================================
-- STDP Migration 0013 — Skill and Competency Intelligence (Phase 04, M04)
-- PROPOSED DESIGN PD-04.x, built under the Project Authority's instruction of
-- 12 Dec 2026; no numbered approved decisions exist for this module.
--   PD-04.1 five-step proficiency scale on skill claims
--   PD-04.2 competency frameworks: required skills + level + weight (per job role)
--   PD-04.3 skill relations (prerequisite / related)
--   PD-04.4 gap analysis: missing / below / met (self-declared) / met (verified)
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('competency.manage', 'M04', 'Manage competency frameworks', 'Create and maintain competency frameworks and skill relations.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.code in ('super_admin', 'group_admin', 'programme_admin', 'learning_admin') and p.code = 'competency.manage';

alter table public.passport_skills add column claimed_level smallint check (claimed_level between 1 and 5);

-- Owner sets the level; once a verification decision exists the claim is frozen (withdraw and re-claim).
create or replace function public.set_skill_level(p_skill_row_id uuid, p_level smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_passport_owner();
  if p_level is null or p_level not between 1 and 5 then
    raise exception 'Level must be between 1 and 5' using errcode = '22023';
  end if;
  if exists (select 1 from public.passport_verifications where skill_row_id = p_skill_row_id) then
    raise exception 'A verified or reviewed claim cannot change level; withdraw it and claim again' using errcode = '23514';
  end if;
  update public.passport_skills set claimed_level = p_level
   where id = p_skill_row_id and owner_id = auth.uid() and status = 'current';
  if not found then
    raise exception 'Skill claim not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.set_skill_level(uuid, smallint) from public, anon;
grant execute on function public.set_skill_level(uuid, smallint) to authenticated;

-- the classified view expanded s.* at creation time, so it must be rebuilt to expose the new column
drop view public.passport_skills_classified;
create view public.passport_skills_classified with (security_invoker = true) as
select s.*,
  case when exists (
    select 1 from public.passport_current_verifications v
    where v.skill_row_id = s.id and v.field_name = 'claim' and v.outcome = 'verified'
      and v.level in ('document_verified', 'institution_verified', 'employer_verified')
  ) then 'externally_verified' else 'self_declared' end as provenance
from public.passport_skills s;
revoke all on public.passport_skills_classified from anon, authenticated;
grant select on public.passport_skills_classified to authenticated;

create type public.framework_status as enum ('draft', 'active', 'retired');

create table public.competency_frameworks (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z][A-Z0-9-]{1,30}$'),
  name        text not null check (char_length(btrim(name)) between 2 and 200),
  description text check (description is null or char_length(description) <= 2000),
  job_role_id uuid references public.master_data_records (id) on delete restrict,
  status      public.framework_status not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create index competency_frameworks_role_idx on public.competency_frameworks (job_role_id);
create index competency_frameworks_created_by_idx on public.competency_frameworks (created_by);
create index competency_frameworks_updated_by_idx on public.competency_frameworks (updated_by);

create table public.competency_requirements (
  id             uuid primary key default gen_random_uuid(),
  framework_id   uuid not null references public.competency_frameworks (id) on delete restrict,
  skill_id       uuid not null references public.master_data_records (id) on delete restrict,
  required_level smallint not null check (required_level between 1 and 5),
  weight         smallint not null default 1 check (weight between 1 and 5),
  status         public.record_status not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null
);
create unique index competency_requirements_uk on public.competency_requirements (framework_id, skill_id) where status = 'active';
create index competency_requirements_framework_idx on public.competency_requirements (framework_id);
create index competency_requirements_skill_idx on public.competency_requirements (skill_id);
create index competency_requirements_created_by_idx on public.competency_requirements (created_by);
create index competency_requirements_updated_by_idx on public.competency_requirements (updated_by);

create table public.skill_relations (
  id               uuid primary key default gen_random_uuid(),
  skill_id         uuid not null references public.master_data_records (id) on delete restrict,
  related_skill_id uuid not null references public.master_data_records (id) on delete restrict,
  relation         text not null check (relation in ('prerequisite', 'related')),
  status           public.record_status not null default 'active',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references auth.users (id) on delete set null,
  updated_by       uuid references auth.users (id) on delete set null,
  constraint skill_relations_not_self check (skill_id <> related_skill_id)
);
create unique index skill_relations_uk on public.skill_relations (skill_id, related_skill_id, relation) where status = 'active';
create index skill_relations_skill_idx on public.skill_relations (skill_id);
create index skill_relations_related_idx on public.skill_relations (related_skill_id);
create index skill_relations_created_by_idx on public.skill_relations (created_by);
create index skill_relations_updated_by_idx on public.skill_relations (updated_by);

-- every referenced record must be an approved skill / job role
create or replace function private.assert_approved_master(p_id uuid, p_type text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if p_id is not null and not exists (
    select 1 from public.master_data_records r join public.master_data_types t on t.id = r.type_id
    where r.id = p_id and t.code = p_type and r.status in ('approved', 'active')) then
    raise exception 'Choose an approved % from the catalogue', replace(p_type, '_', ' ') using errcode = '23514';
  end if;
end;
$$;
create or replace function private.enforce_framework_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.job_role_id, 'job_role');
  return new;
end;
$$;
create or replace function private.enforce_requirement_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.skill_id, 'skill');
  return new;
end;
$$;
create or replace function private.enforce_relation_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.skill_id, 'skill');
  perform private.assert_approved_master(new.related_skill_id, 'skill');
  return new;
end;
$$;
create trigger competency_frameworks_refs before insert or update on public.competency_frameworks
  for each row execute function private.enforce_framework_refs();
create trigger competency_requirements_refs before insert or update on public.competency_requirements
  for each row execute function private.enforce_requirement_refs();
create trigger skill_relations_refs before insert or update on public.skill_relations
  for each row execute function private.enforce_relation_refs();

do $$
declare t text;
begin
  foreach t in array array['competency_frameworks', 'competency_requirements', 'skill_relations'] loop
    execute format('create trigger %I_metadata before insert or update on public.%I for each row execute function private.set_record_metadata()', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I_select on public.%I for select to authenticated using (private.current_account_active())', t, t);
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (private.has_platform_permission(%L))', t, t, 'competency.manage');
    execute format('create policy %I_update on public.%I for update to authenticated using (private.has_platform_permission(%L)) with check (private.has_platform_permission(%L))', t, t, 'competency.manage', 'competency.manage');
  end loop;
end $$;
grant insert (code, name, description, job_role_id, status) on public.competency_frameworks to authenticated;
grant update (name, description, job_role_id, status) on public.competency_frameworks to authenticated;
grant insert (framework_id, skill_id, required_level, weight) on public.competency_requirements to authenticated;
grant update (required_level, weight, status) on public.competency_requirements to authenticated;
grant insert (skill_id, related_skill_id, relation) on public.skill_relations to authenticated;
grant update (status) on public.skill_relations to authenticated;

-- Gap analysis for the signed-in person. Definer so skill names resolve for participants (who cannot
-- read master data directly); it only ever reads the caller's own claims (owner_id = auth.uid()).
create or replace function public.my_competency_gaps(p_framework_id uuid)
returns table (
  requirement_id uuid, skill_id uuid, skill_name text, required_level smallint, weight smallint,
  claimed_level smallint, provenance text, gap_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.skill_id, r.name::text, q.required_level, q.weight, s.claimed_level, s.provenance::text,
    case
      when s.id is null then 'missing'
      when coalesce(s.claimed_level, 0) < q.required_level then 'below'
      when s.provenance = 'externally_verified' then 'met_verified'
      else 'met_self_declared'
    end
  from public.competency_requirements q
  join public.master_data_records r on r.id = q.skill_id
  left join public.passport_skills_classified s
         on s.skill_id = q.skill_id and s.owner_id = auth.uid() and s.status = 'current'
  where q.framework_id = p_framework_id and q.status = 'active'
  order by q.weight desc, r.name;
$$;
revoke execute on function public.my_competency_gaps(uuid) from public, anon;
grant execute on function public.my_competency_gaps(uuid) to authenticated;

-- Approved records are authorised reference data: everyone who is signed in may read them, so skill and
-- role pick-lists work for participants (proposed / under-review records stay private to their proposers
-- and master-data staff).
drop policy master_data_records_select on public.master_data_records;
create policy master_data_records_select on public.master_data_records
  for select to authenticated
  using (
    status in ('approved', 'active', 'inactive', 'deprecated', 'merged')
    or (status = 'archived' and approved_at is not null)
    or created_by = (select auth.uid())
    or private.has_permission('masterdata.read', null)
  );
