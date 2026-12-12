-- =============================================================================
-- STDP Migration 0014 — Professional Learning Management (Phase 05, M05)
-- PROPOSED DESIGN PD-05.x (Project Authority instruction of 12 Dec 2026).
--   PD-05.1 programmes (published catalogue) with courses and the skills they develop
--   PD-05.2 enrolment: participant requests, a learning administrator of the participant's
--           organisation decides; capacity enforced on approval; withdrawal keeps history
--   PD-05.3 course progress recorded by a learning administrator (validated progress: Phase 08)
--   PD-05.4 suggestions: published programmes that develop the skills missing from a framework
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('learning.manage',            'M05', 'Manage programmes',          'Create and maintain programmes, courses and skill outcomes.', false),
  ('learning.enrolments.manage', 'M05', 'Manage enrolments',          'Decide enrolment requests and record course progress for the organisation.', false),
  ('learning.enrol',             'M05', 'Enrol in programmes',        'Request and withdraw own enrolments.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','learning.manage'), ('group_admin','learning.manage'), ('programme_admin','learning.manage'), ('learning_admin','learning.manage'),
  ('super_admin','learning.enrolments.manage'), ('group_admin','learning.enrolments.manage'),
  ('programme_admin','learning.enrolments.manage'), ('learning_admin','learning.enrolments.manage'),
  ('organisation_admin','learning.enrolments.manage'),
  ('super_admin','learning.enrol'), ('participant','learning.enrol'), ('student','learning.enrol'), ('professional','learning.enrol')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create type public.programme_status as enum ('draft', 'published', 'retired');
create type public.enrolment_status as enum ('requested', 'active', 'completed', 'withdrawn', 'rejected');
create type public.course_progress_status as enum ('not_started', 'in_progress', 'completed');

create table public.programmes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z][A-Z0-9-]{1,30}$'),
  name        text not null check (char_length(btrim(name)) between 2 and 200),
  description text check (description is null or char_length(description) <= 4000),
  status      public.programme_status not null default 'draft',
  capacity    integer check (capacity is null or capacity > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create index programmes_created_by_idx on public.programmes (created_by);
create index programmes_updated_by_idx on public.programmes (updated_by);

create table public.courses (
  id           uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  title        text not null check (char_length(btrim(title)) between 2 and 200),
  sequence     smallint not null default 1 check (sequence >= 1),
  hours        numeric(6, 1) check (hours is null or hours > 0),
  is_practical boolean not null default false,
  status       public.record_status not null default 'active',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null
);
create index courses_programme_idx on public.courses (programme_id, sequence);
create index courses_created_by_idx on public.courses (created_by);
create index courses_updated_by_idx on public.courses (updated_by);

create table public.programme_skills (
  id           uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  skill_id     uuid not null references public.master_data_records (id) on delete restrict,
  level        smallint not null check (level between 1 and 5),
  status       public.record_status not null default 'active',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null
);
create unique index programme_skills_uk on public.programme_skills (programme_id, skill_id) where status = 'active';
create index programme_skills_programme_idx on public.programme_skills (programme_id);
create index programme_skills_skill_idx on public.programme_skills (skill_id);
create index programme_skills_created_by_idx on public.programme_skills (created_by);
create index programme_skills_updated_by_idx on public.programme_skills (updated_by);

create or replace function private.enforce_programme_skill_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  perform private.assert_approved_master(new.skill_id, 'skill');
  return new;
end;
$$;
create trigger programme_skills_refs before insert or update on public.programme_skills
  for each row execute function private.enforce_programme_skill_refs();

create table public.enrolments (
  id              uuid primary key default gen_random_uuid(),
  programme_id    uuid not null references public.programmes (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.enrolment_status not null default 'requested',
  requested_at    timestamptz not null default now(),
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_reason text,
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create unique index enrolments_open_uk on public.enrolments (programme_id, participant_id) where status in ('requested', 'active');
create index enrolments_programme_idx on public.enrolments (programme_id, status);
create index enrolments_participant_idx on public.enrolments (participant_id);
create index enrolments_org_idx on public.enrolments (organisation_id, status);
create index enrolments_decided_by_idx on public.enrolments (decided_by);
create index enrolments_created_by_idx on public.enrolments (created_by);
create index enrolments_updated_by_idx on public.enrolments (updated_by);

create table public.course_progress (
  id            uuid primary key default gen_random_uuid(),
  enrolment_id  uuid not null references public.enrolments (id) on delete restrict,
  course_id     uuid not null references public.courses (id) on delete restrict,
  status        public.course_progress_status not null default 'not_started',
  note          text check (note is null or char_length(note) <= 1000),
  recorded_by   uuid references auth.users (id) on delete set null,
  recorded_at   timestamptz not null default now(),
  unique (enrolment_id, course_id)
);
create index course_progress_course_idx on public.course_progress (course_id);
create index course_progress_recorded_by_idx on public.course_progress (recorded_by);

do $$
declare t text;
begin
  foreach t in array array['programmes', 'courses', 'programme_skills', 'enrolments'] loop
    execute format('create trigger %I_metadata before insert or update on public.%I for each row execute function private.set_record_metadata()', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t, t);
  end loop;
  execute 'create trigger course_progress_audit after insert or update or delete on public.course_progress for each row execute function private.audit_row_change()';
end $$;

-- ---------------------------------------------------------------- RLS + grants
revoke all on public.programmes, public.courses, public.programme_skills, public.enrolments, public.course_progress from anon, authenticated;
grant select on public.programmes, public.courses, public.programme_skills, public.enrolments, public.course_progress to authenticated;
alter table public.programmes enable row level security;
alter table public.courses enable row level security;
alter table public.programme_skills enable row level security;
alter table public.enrolments enable row level security;
alter table public.course_progress enable row level security;

create policy programmes_select on public.programmes for select to authenticated
  using (status = 'published' or private.has_permission('learning.manage', null) or private.has_permission('learning.enrolments.manage', null));
create policy courses_select on public.courses for select to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy programme_skills_select on public.programme_skills for select to authenticated
  using (exists (select 1 from public.programmes p where p.id = programme_id));
create policy enrolments_select on public.enrolments for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('learning.enrolments.manage', organisation_id));
create policy course_progress_select on public.course_progress for select to authenticated
  using (exists (select 1 from public.enrolments e where e.id = enrolment_id));

-- catalogue writes: learning.manage (anywhere = catalogue is platform-wide)
do $$
declare t text;
begin
  foreach t in array array['programmes', 'courses', 'programme_skills'] loop
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (private.has_permission(%L, null))', t, t, 'learning.manage');
    execute format('create policy %I_update on public.%I for update to authenticated using (private.has_permission(%L, null)) with check (private.has_permission(%L, null))', t, t, 'learning.manage', 'learning.manage');
  end loop;
end $$;
grant insert (code, name, description, status, capacity) on public.programmes to authenticated;
grant update (name, description, status, capacity) on public.programmes to authenticated;
grant insert (programme_id, title, sequence, hours, is_practical) on public.courses to authenticated;
grant update (title, sequence, hours, is_practical, status) on public.courses to authenticated;
grant insert (programme_id, skill_id, level) on public.programme_skills to authenticated;
grant update (level, status) on public.programme_skills to authenticated;

-- ---------------------------------------------------------------- RPCs
create or replace function private.notify_org_managers(p_org uuid, p_permission text, p_kind text, p_title text, p_link text)
returns void language sql security definer set search_path = '' as $$
  select private.notify(u.user_id, p_kind, p_title, null, p_link)
  from (
    select distinct m.user_id
    from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
    join public.roles r on r.id = mr.role_id and r.status = 'active'
    join public.role_permissions rp on rp.role_id = r.id
    join public.permissions p on p.id = rp.permission_id and p.code = p_permission
    where m.status = 'active' and (r.scope = 'platform' or m.organisation_id = p_org)
  ) u;
$$;
revoke execute on function private.notify_org_managers(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.request_enrolment(p_programme_id uuid)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_row public.enrolments;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not private.has_permission('learning.enrol', v_org) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select * into v_prog from public.programmes where id = p_programme_id;
  if v_prog.id is null or v_prog.status <> 'published' then
    raise exception 'This programme is not open for enrolment' using errcode = '23514';
  end if;
  insert into public.enrolments (programme_id, participant_id, organisation_id)
  values (p_programme_id, auth.uid(), v_org) returning * into v_row;
  perform private.notify_org_managers(v_org, 'learning.enrolments.manage', 'enrolment.requested',
    'Enrolment requested: ' || v_prog.name, '/admin/enrolments');
  return v_row;
end;
$$;

create or replace function public.decide_enrolment(p_enrolment_id uuid, p_approve boolean, p_reason text)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_cap integer; v_taken integer; v_name text;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id for update;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('learning.enrolments.manage', v_e.organisation_id) then
    raise exception 'Not authorised to decide this enrolment' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot decide your own enrolment' using errcode = '42501';
  end if;
  if v_e.status <> 'requested' then
    raise exception 'Only requested enrolments can be decided' using errcode = '23514';
  end if;
  if not p_approve and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A rejection needs a reason of at least 5 characters' using errcode = '22023';
  end if;
  select capacity, name into v_cap, v_name from public.programmes where id = v_e.programme_id;
  if p_approve and v_cap is not null then
    select count(*) into v_taken from public.enrolments where programme_id = v_e.programme_id and status = 'active';
    if v_taken >= v_cap then
      raise exception 'The programme is full' using errcode = '23514';
    end if;
  end if;
  update public.enrolments
     set status = case when p_approve then 'active'::public.enrolment_status else 'rejected'::public.enrolment_status end,
         decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(p_reason), '')
   where id = p_enrolment_id returning * into v_e;
  perform private.notify(v_e.participant_id, 'enrolment.decided',
    'Your enrolment in ' || v_name || ' was ' || case when p_approve then 'approved' else 'declined' end,
    nullif(btrim(p_reason), ''), '/participant/learning');
  return v_e;
end;
$$;

create or replace function public.withdraw_enrolment(p_enrolment_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.enrolments set status = 'withdrawn'
   where id = p_enrolment_id and participant_id = auth.uid() and status in ('requested', 'active');
  if not found then raise exception 'Enrolment not found or cannot be withdrawn' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.record_course_progress(p_enrolment_id uuid, p_course_id uuid, p_status public.course_progress_status, p_note text)
returns public.course_progress
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_row public.course_progress;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('learning.enrolments.manage', v_e.organisation_id) then
    raise exception 'Not authorised to record progress' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot record progress on your own enrolment' using errcode = '42501';
  end if;
  if v_e.status <> 'active' then
    raise exception 'Progress can only be recorded on an active enrolment' using errcode = '23514';
  end if;
  if not exists (select 1 from public.courses c where c.id = p_course_id and c.programme_id = v_e.programme_id and c.status = 'active') then
    raise exception 'That course is not part of the programme' using errcode = '23514';
  end if;
  insert into public.course_progress (enrolment_id, course_id, status, note, recorded_by)
  values (p_enrolment_id, p_course_id, p_status, nullif(btrim(p_note), ''), auth.uid())
  on conflict (enrolment_id, course_id) do update
    set status = excluded.status, note = excluded.note, recorded_by = auth.uid(), recorded_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- Published programmes that develop skills the person is missing or below level on.
create or replace function public.programme_suggestions(p_framework_id uuid)
returns table (programme_id uuid, programme_name text, skills_covered integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, count(*)::integer
  from public.my_competency_gaps(p_framework_id) g
  join public.programme_skills ps on ps.skill_id = g.skill_id and ps.status = 'active' and ps.level >= g.required_level
  join public.programmes p on p.id = ps.programme_id and p.status = 'published'
  where g.gap_status in ('missing', 'below')
  group by p.id, p.name
  order by count(*) desc, p.name;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.request_enrolment(uuid)', 'public.decide_enrolment(uuid, boolean, text)', 'public.withdraw_enrolment(uuid)',
    'public.record_course_progress(uuid, uuid, public.course_progress_status, text)', 'public.programme_suggestions(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
