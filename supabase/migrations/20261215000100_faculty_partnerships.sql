-- =============================================================================
-- STDP Migration 0015 — Faculty (M06) and Institutional Partnerships (M07), Phase 06
-- PROPOSED DESIGN PD-06.x / PD-07.x (Project Authority instruction of 12 Dec 2026).
--   PD-06.1 a person applies as faculty (tier: faculty / trainer / master trainer / mentor);
--           a faculty administrator approves, suspends or reactivates; self-approval refused
--   PD-06.2 faculty declare the skills they teach (approved skills only)
--   PD-06.3 only active faculty can be allocated to a course; allocations end, never delete
--   PD-07.1 a partnership links a partner organisation to Swetark with a type, term and status
--   PD-07.2 partnerships can be linked to programmes; visiting faculty carry their partnership
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('faculty.apply',        'M06', 'Apply as faculty',      'Apply to become faculty and maintain own faculty profile.', false),
  ('faculty.manage',       'M06', 'Manage faculty',        'Decide faculty applications and allocate faculty to courses.', false),
  ('partnerships.read',    'M07', 'View partnerships',     'View partnerships of the organisation.', false),
  ('partnerships.manage',  'M07', 'Manage partnerships',   'Create and maintain partnerships and link them to programmes.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','faculty.apply'), ('participant','faculty.apply'), ('student','faculty.apply'), ('professional','faculty.apply'),
  ('faculty','faculty.apply'), ('trainer','faculty.apply'), ('master_trainer','faculty.apply'), ('mentor','faculty.apply'),
  ('super_admin','faculty.manage'), ('group_admin','faculty.manage'), ('programme_admin','faculty.manage'), ('learning_admin','faculty.manage'),
  ('super_admin','partnerships.manage'), ('group_admin','partnerships.manage'), ('programme_admin','partnerships.manage'),
  ('super_admin','partnerships.read'), ('group_admin','partnerships.read'), ('programme_admin','partnerships.read'),
  ('organisation_admin','partnerships.read'), ('institutional_partner','partnerships.read')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create type public.faculty_tier as enum ('faculty', 'trainer', 'master_trainer', 'mentor');
create type public.faculty_status as enum ('applied', 'active', 'suspended', 'withdrawn', 'rejected');
create type public.partnership_type as enum ('university', 'professional_body', 'corporate', 'knowledge_alliance');
create type public.partnership_status as enum ('proposed', 'active', 'ended');

-- ------------------------------------------------------------- partnerships (first: faculty refers to it)
create table public.partnerships (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  partnership_type public.partnership_type not null,
  status          public.partnership_status not null default 'proposed',
  starts_on       date,
  ends_on         date,
  summary         text check (summary is null or char_length(summary) <= 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null,
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create unique index partnerships_open_uk on public.partnerships (organisation_id, partnership_type) where status <> 'ended';
create index partnerships_org_idx on public.partnerships (organisation_id);
create index partnerships_created_by_idx on public.partnerships (created_by);
create index partnerships_updated_by_idx on public.partnerships (updated_by);

create table public.partnership_programmes (
  id             uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete restrict,
  programme_id   uuid not null references public.programmes (id) on delete restrict,
  status         public.record_status not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null
);
create unique index partnership_programmes_uk on public.partnership_programmes (partnership_id, programme_id) where status = 'active';
create index partnership_programmes_partnership_idx on public.partnership_programmes (partnership_id);
create index partnership_programmes_programme_idx on public.partnership_programmes (programme_id);
create index partnership_programmes_created_by_idx on public.partnership_programmes (created_by);
create index partnership_programmes_updated_by_idx on public.partnership_programmes (updated_by);

-- ------------------------------------------------------------- faculty
create table public.faculty_profiles (
  user_id         uuid primary key references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  tier            public.faculty_tier not null default 'faculty',
  status          public.faculty_status not null default 'applied',
  headline        text not null check (char_length(btrim(headline)) between 2 and 160),
  bio             text check (bio is null or char_length(bio) <= 3000),
  partnership_id  uuid references public.partnerships (id) on delete restrict,
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_reason text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create index faculty_profiles_org_idx on public.faculty_profiles (organisation_id);
create index faculty_profiles_partnership_idx on public.faculty_profiles (partnership_id);
create index faculty_profiles_decided_by_idx on public.faculty_profiles (decided_by);
create index faculty_profiles_created_by_idx on public.faculty_profiles (created_by);
create index faculty_profiles_updated_by_idx on public.faculty_profiles (updated_by);

create table public.faculty_skills (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.faculty_profiles (user_id) on delete restrict,
  skill_id  uuid not null references public.master_data_records (id) on delete restrict,
  status    public.record_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null
);
create unique index faculty_skills_uk on public.faculty_skills (user_id, skill_id) where status = 'active';
create index faculty_skills_user_idx on public.faculty_skills (user_id);
create index faculty_skills_skill_idx on public.faculty_skills (skill_id);
create index faculty_skills_created_by_idx on public.faculty_skills (created_by);
create index faculty_skills_updated_by_idx on public.faculty_skills (updated_by);

create or replace function private.enforce_faculty_skill_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.skill_id, 'skill');
  return new;
end;
$$;
create trigger faculty_skills_refs before insert or update on public.faculty_skills
  for each row execute function private.enforce_faculty_skill_refs();

create table public.faculty_allocations (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete restrict,
  faculty_id  uuid not null references public.faculty_profiles (user_id) on delete restrict,
  role        text not null default 'lead' check (role in ('lead', 'support')),
  status      public.record_status not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create unique index faculty_allocations_uk on public.faculty_allocations (course_id, faculty_id) where status = 'active';
create index faculty_allocations_course_idx on public.faculty_allocations (course_id);
create index faculty_allocations_faculty_idx on public.faculty_allocations (faculty_id);
create index faculty_allocations_created_by_idx on public.faculty_allocations (created_by);
create index faculty_allocations_updated_by_idx on public.faculty_allocations (updated_by);

do $$
declare t text;
begin
  foreach t in array array['partnerships', 'partnership_programmes', 'faculty_profiles', 'faculty_skills', 'faculty_allocations'] loop
    execute format('create trigger %I_metadata before insert or update on public.%I for each row execute function private.set_record_metadata()', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t, t);
  end loop;
end $$;

-- ------------------------------------------------------------- RLS + grants
revoke all on public.partnerships, public.partnership_programmes, public.faculty_profiles, public.faculty_skills, public.faculty_allocations from anon, authenticated;
grant select on public.partnerships, public.partnership_programmes, public.faculty_profiles, public.faculty_skills, public.faculty_allocations to authenticated;
alter table public.partnerships enable row level security;
alter table public.partnership_programmes enable row level security;
alter table public.faculty_profiles enable row level security;
alter table public.faculty_skills enable row level security;
alter table public.faculty_allocations enable row level security;

create policy partnerships_select on public.partnerships for select to authenticated
  using (private.has_permission('partnerships.read', organisation_id) or private.has_permission('partnerships.manage', null));
create policy partnerships_insert on public.partnerships for insert to authenticated
  with check (private.has_permission('partnerships.manage', null));
create policy partnerships_update on public.partnerships for update to authenticated
  using (private.has_permission('partnerships.manage', null)) with check (private.has_permission('partnerships.manage', null));
grant insert (organisation_id, partnership_type, status, starts_on, ends_on, summary) on public.partnerships to authenticated;
grant update (status, starts_on, ends_on, summary) on public.partnerships to authenticated;

create policy partnership_programmes_select on public.partnership_programmes for select to authenticated
  using (exists (select 1 from public.partnerships p where p.id = partnership_id));
create policy partnership_programmes_insert on public.partnership_programmes for insert to authenticated
  with check (private.has_permission('partnerships.manage', null));
create policy partnership_programmes_update on public.partnership_programmes for update to authenticated
  using (private.has_permission('partnerships.manage', null)) with check (private.has_permission('partnerships.manage', null));
grant insert (partnership_id, programme_id) on public.partnership_programmes to authenticated;
grant update (status) on public.partnership_programmes to authenticated;

-- faculty directory: active faculty are visible to any active account; own and managed rows always
create policy faculty_profiles_select on public.faculty_profiles for select to authenticated
  using (user_id = (select auth.uid()) or status = 'active' or private.has_permission('faculty.manage', null));
create policy faculty_profiles_update_own on public.faculty_profiles for update to authenticated
  using (user_id = (select auth.uid()) and status in ('applied', 'active'))
  with check (user_id = (select auth.uid()));
grant update (headline, bio) on public.faculty_profiles to authenticated;

create policy faculty_skills_select on public.faculty_skills for select to authenticated
  using (exists (select 1 from public.faculty_profiles f where f.user_id = faculty_skills.user_id));
create policy faculty_skills_insert on public.faculty_skills for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.faculty_profiles f where f.user_id = (select auth.uid()) and f.status in ('applied', 'active')));
create policy faculty_skills_update on public.faculty_skills for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant insert (user_id, skill_id) on public.faculty_skills to authenticated;
grant update (status) on public.faculty_skills to authenticated;

create policy faculty_allocations_select on public.faculty_allocations for select to authenticated
  using (faculty_id = (select auth.uid()) or private.has_permission('faculty.manage', null));

-- ------------------------------------------------------------- RPCs
create or replace function public.apply_as_faculty(p_tier public.faculty_tier, p_headline text, p_bio text)
returns public.faculty_profiles
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_row public.faculty_profiles; v_name text;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not private.has_permission('faculty.apply', v_org) then
    raise exception 'You cannot apply as faculty' using errcode = '42501';
  end if;
  if exists (select 1 from public.faculty_profiles where user_id = auth.uid() and status in ('applied', 'active', 'suspended')) then
    raise exception 'You already have a faculty profile' using errcode = '23505';
  end if;
  insert into public.faculty_profiles (user_id, organisation_id, tier, headline, bio)
  values (auth.uid(), v_org, p_tier, p_headline, nullif(btrim(p_bio), ''))
  on conflict (user_id) do update
    set tier = excluded.tier, headline = excluded.headline, bio = excluded.bio, status = 'applied',
        decided_by = null, decided_at = null, decision_reason = null
  returning * into v_row;
  select full_name into v_name from public.profiles where id = auth.uid();
  perform private.notify_org_managers(v_org, 'faculty.manage', 'faculty.applied', 'Faculty application: ' || coalesce(v_name, 'a participant'), '/admin/faculty');
  return v_row;
end;
$$;

create or replace function public.decide_faculty(p_user_id uuid, p_action text, p_reason text)
returns public.faculty_profiles
language plpgsql security definer set search_path = '' as $$
declare v_row public.faculty_profiles; v_new public.faculty_status;
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to manage faculty' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot decide your own faculty application' using errcode = '42501';
  end if;
  select * into v_row from public.faculty_profiles where user_id = p_user_id for update;
  if v_row.user_id is null then raise exception 'Faculty profile not found' using errcode = 'P0002'; end if;
  if p_action not in ('approve', 'reject', 'suspend', 'reactivate') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if p_action in ('reject', 'suspend') and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if (p_action in ('approve', 'reject') and v_row.status <> 'applied')
     or (p_action = 'suspend' and v_row.status <> 'active')
     or (p_action = 'reactivate' and v_row.status <> 'suspended') then
    raise exception 'That action is not possible from status %', v_row.status using errcode = '23514';
  end if;
  v_new := case p_action when 'approve' then 'active' when 'reactivate' then 'active' when 'reject' then 'rejected' else 'suspended' end;
  update public.faculty_profiles set status = v_new, decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(p_reason), '')
   where user_id = p_user_id returning * into v_row;
  if v_new = 'suspended' then
    update public.faculty_allocations set status = 'inactive' where faculty_id = p_user_id and status = 'active';
  end if;
  perform private.notify(p_user_id, 'faculty.decided', 'Your faculty status is now ' || v_new::text, nullif(btrim(p_reason), ''), '/participant/faculty');
  return v_row;
end;
$$;

create or replace function public.allocate_faculty(p_course_id uuid, p_faculty_id uuid, p_role text)
returns public.faculty_allocations
language plpgsql security definer set search_path = '' as $$
declare v_row public.faculty_allocations;
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to allocate faculty' using errcode = '42501';
  end if;
  if not exists (select 1 from public.faculty_profiles where user_id = p_faculty_id and status = 'active') then
    raise exception 'Only active faculty can be allocated' using errcode = '23514';
  end if;
  if not exists (select 1 from public.courses where id = p_course_id and status = 'active') then
    raise exception 'Course not found' using errcode = 'P0002';
  end if;
  insert into public.faculty_allocations (course_id, faculty_id, role) values (p_course_id, p_faculty_id, coalesce(p_role, 'lead'))
  returning * into v_row;
  perform private.notify(p_faculty_id, 'faculty.allocated', 'You have been allocated to a course', null, '/participant/faculty');
  return v_row;
end;
$$;

create or replace function public.end_allocation(p_allocation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to allocate faculty' using errcode = '42501';
  end if;
  update public.faculty_allocations set status = 'inactive' where id = p_allocation_id and status = 'active';
  if not found then raise exception 'Allocation not found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.set_faculty_partnership(p_user_id uuid, p_partnership_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to manage faculty' using errcode = '42501';
  end if;
  if p_partnership_id is not null and not exists (select 1 from public.partnerships where id = p_partnership_id and status = 'active') then
    raise exception 'The partnership must be active' using errcode = '23514';
  end if;
  update public.faculty_profiles set partnership_id = p_partnership_id where user_id = p_user_id;
  if not found then raise exception 'Faculty profile not found' using errcode = 'P0002'; end if;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.apply_as_faculty(public.faculty_tier, text, text)', 'public.decide_faculty(uuid, text, text)',
    'public.allocate_faculty(uuid, uuid, text)', 'public.end_allocation(uuid)', 'public.set_faculty_partnership(uuid, uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
