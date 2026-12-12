-- =============================================================================
-- Migration 0024 — M05 course sessions (schedule) and learning pathways
-- Proposed designs (NOT approved numbered decisions; need Project Authority approval of the wording):
--   PD-05.2 a course has dated sessions (online, in person or hybrid) with an optional facilitator, who must be
--           active faculty. Sessions are cancelled with a reason, never deleted.
--   PD-05.3 a learning pathway is an ordered list of programmes. Pathways are ADVISORY: they show a learner their
--           place and the next programme; they do not block enrolment (enrolment rules are unchanged).
-- =============================================================================
create type public.session_mode as enum ('online', 'in_person', 'hybrid');
create type public.session_status as enum ('scheduled', 'cancelled');

create table public.course_sessions (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references public.courses (id) on delete restrict,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  mode           public.session_mode not null default 'online',
  location       text check (location is null or char_length(location) <= 300),
  facilitator_id uuid references public.faculty_profiles (user_id) on delete restrict,
  capacity       integer check (capacity is null or capacity > 0),
  status         public.session_status not null default 'scheduled',
  cancel_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_by     uuid references auth.users (id) on delete set null,
  check (ends_at > starts_at),
  check (status <> 'cancelled' or char_length(btrim(coalesce(cancel_reason, ''))) >= 5)
);
create index course_sessions_course_idx on public.course_sessions (course_id, starts_at);
create index course_sessions_facilitator_idx on public.course_sessions (facilitator_id);
create index course_sessions_created_by_idx on public.course_sessions (created_by);
create index course_sessions_updated_by_idx on public.course_sessions (updated_by);

create or replace function private.enforce_session_refs() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.facilitator_id is not null and not exists (
      select 1 from public.faculty_profiles f where f.user_id = new.facilitator_id and f.status = 'active') then
    raise exception 'The facilitator must be active faculty' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger course_sessions_refs before insert or update on public.course_sessions
  for each row execute function private.enforce_session_refs();

create table public.learning_pathways (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z][A-Z0-9-]{1,30}$'),
  name        text not null check (char_length(btrim(name)) between 2 and 200),
  description text check (description is null or char_length(description) <= 4000),
  status      public.programme_status not null default 'draft',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null,
  updated_by  uuid references auth.users (id) on delete set null
);
create index learning_pathways_created_by_idx on public.learning_pathways (created_by);
create index learning_pathways_updated_by_idx on public.learning_pathways (updated_by);

create table public.pathway_steps (
  id           uuid primary key default gen_random_uuid(),
  pathway_id   uuid not null references public.learning_pathways (id) on delete restrict,
  programme_id uuid not null references public.programmes (id) on delete restrict,
  sequence     smallint not null check (sequence >= 1),
  status       public.record_status not null default 'active',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null
);
create unique index pathway_steps_programme_uk on public.pathway_steps (pathway_id, programme_id) where status = 'active';
create unique index pathway_steps_sequence_uk on public.pathway_steps (pathway_id, sequence) where status = 'active';
create index pathway_steps_pathway_idx on public.pathway_steps (pathway_id);
create index pathway_steps_programme_idx on public.pathway_steps (programme_id);
create index pathway_steps_created_by_idx on public.pathway_steps (created_by);
create index pathway_steps_updated_by_idx on public.pathway_steps (updated_by);

do $$
declare t text;
begin
  foreach t in array array['course_sessions', 'learning_pathways', 'pathway_steps'] loop
    execute format('create trigger %I_metadata before insert or update on public.%I for each row execute function private.set_record_metadata()', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- reading: sessions follow the course's visibility (published programmes, or managers); pathways when published
create policy course_sessions_select on public.course_sessions for select to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id));
create policy learning_pathways_select on public.learning_pathways for select to authenticated
  using (status = 'published' or private.has_permission('learning.manage', null));
create policy pathway_steps_select on public.pathway_steps for select to authenticated
  using (exists (select 1 from public.learning_pathways p where p.id = pathway_id));

-- writing: learning.manage (platform-wide catalogue)
create policy course_sessions_insert on public.course_sessions for insert to authenticated
  with check (private.has_permission('learning.manage', null));
create policy course_sessions_update on public.course_sessions for update to authenticated
  using (private.has_permission('learning.manage', null)) with check (private.has_permission('learning.manage', null));
create policy learning_pathways_insert on public.learning_pathways for insert to authenticated
  with check (private.has_permission('learning.manage', null));
create policy learning_pathways_update on public.learning_pathways for update to authenticated
  using (private.has_permission('learning.manage', null)) with check (private.has_permission('learning.manage', null));
create policy pathway_steps_insert on public.pathway_steps for insert to authenticated
  with check (private.has_permission('learning.manage', null));
create policy pathway_steps_update on public.pathway_steps for update to authenticated
  using (private.has_permission('learning.manage', null)) with check (private.has_permission('learning.manage', null));

grant insert (course_id, starts_at, ends_at, mode, location, facilitator_id, capacity) on public.course_sessions to authenticated;
grant update (starts_at, ends_at, mode, location, facilitator_id, capacity, status, cancel_reason) on public.course_sessions to authenticated;
grant insert (code, name, description) on public.learning_pathways to authenticated;
grant update (name, description, status) on public.learning_pathways to authenticated;
grant insert (pathway_id, programme_id, sequence) on public.pathway_steps to authenticated;
grant update (sequence, status) on public.pathway_steps to authenticated;

-- A learner's place on each published pathway (advisory). "next" = the first step not yet completed.
create or replace function public.my_pathways()
returns table (pathway_id uuid, pathway_name text, programme_id uuid, programme_name text, step_no smallint,
               step_state text, is_next boolean)
language sql stable security definer set search_path = '' as $$
  with steps as (
    select p.id as pid, p.name::text as pname, s.programme_id as prog, g.name::text as gname, s.sequence as seq,
      case
        when exists (select 1 from public.enrolments e where e.programme_id = s.programme_id and e.participant_id = auth.uid() and e.status = 'completed') then 'completed'
        when exists (select 1 from public.enrolments e where e.programme_id = s.programme_id and e.participant_id = auth.uid() and e.status = 'active') then 'in_progress'
        when exists (select 1 from public.enrolments e where e.programme_id = s.programme_id and e.participant_id = auth.uid() and e.status = 'requested') then 'requested'
        else 'not_started' end as state
    from public.learning_pathways p
    join public.pathway_steps s on s.pathway_id = p.id and s.status = 'active'
    join public.programmes g on g.id = s.programme_id and g.status = 'published'
    where p.status = 'published' and auth.uid() is not null
  )
  select pid, pname, prog, gname, seq, state,
         (state <> 'completed' and seq = min(seq) filter (where state <> 'completed') over (partition by pid))
  from steps
  order by pname, seq;
$$;

revoke execute on function public.my_pathways() from public, anon;
grant execute on function public.my_pathways() to authenticated;
