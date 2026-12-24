-- Phase 83 — Know Your Applicant (START.AD), proposed design PD-18.1.
-- Source: the Project Authority's "Application Development Handover — Know Your Applicant" (24 Dec 2026).
-- Adds a versioned applicant discovery questionnaire with its own version namespace (AD36), so any other
-- questionnaire (for example an earlier detailed one) can live beside it under a different namespace with its own
-- identifiers. The simplified questionnaire has 8 sections and 36 questions. Nothing here is an examination, an
-- eligibility check or a matching rule, and nothing here blocks any other part of the app.
--   * Applicants answer, skip, clear and change their own answers; progress is recalculated on every save.
--   * Authorised administrators view, filter, compare and export profile responses for their own organisations.
--   * Wording and options change only through a draft version that is published; published versions and
--     the answers given under them are preserved.
-- All tables are reached only through the functions below (no direct table access from the app).
-- Roles (decided by the Project Authority, 24 Dec 2026): complete = Participant, Student; view = Super, Group, Organisation,
-- Programme and Learning Administrator and Management and Executive User; export = Super, Group, Organisation Administrator;
-- manage wording and versions = Super, Group and Learning Administrator.

-- ---------------------------------------------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------------------------------------------
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('applicant_profile.self',   'M02', 'Complete my Know Yourself profile', 'Answer, change and clear one''s own Know Yourself questionnaire.', false),
  ('applicant_profile.read',   'M02', 'View applicant profiles',           'View applicant profile responses, completion and groups for organisations where held.', false),
  ('applicant_profile.export', 'M02', 'Export applicant profiles',         'Export applicant profile responses for organisations where held.', false),
  ('applicant_profile.manage', 'M02', 'Manage the questionnaire',          'Create, edit and publish versions of the Know Yourself questionnaire.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
  from (values
    ('participant', 'applicant_profile.self'), ('student', 'applicant_profile.self'), ('super_admin', 'applicant_profile.self'),
    ('super_admin', 'applicant_profile.read'), ('group_admin', 'applicant_profile.read'), ('organisation_admin', 'applicant_profile.read'),
    ('programme_admin', 'applicant_profile.read'), ('learning_admin', 'applicant_profile.read'), ('management_executive', 'applicant_profile.read'),
    ('super_admin', 'applicant_profile.export'), ('group_admin', 'applicant_profile.export'), ('organisation_admin', 'applicant_profile.export'),
    ('super_admin', 'applicant_profile.manage'), ('group_admin', 'applicant_profile.manage'), ('learning_admin', 'applicant_profile.manage')
  ) as m(role_code, perm_code)
  join public.roles r on r.code = m.role_code
  join public.permissions p on p.code = m.perm_code;

-- ---------------------------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------------------------
create table public.ad_versions (
  id             uuid primary key default gen_random_uuid(),
  namespace      text not null default 'AD36' check (namespace ~ '^[A-Z][A-Z0-9]{1,15}$'),
  version_number integer not null check (version_number >= 1),
  code           text not null unique,
  name           text not null check (char_length(name) between 3 and 120),
  status         text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  based_on       uuid references public.ad_versions (id) on delete restrict,
  published_at   timestamptz,
  retired_at     timestamptz,
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) on delete set null,
  updated_at     timestamptz not null default now(),
  updated_by     uuid references auth.users (id) on delete set null,
  unique (namespace, version_number),
  check (code = namespace || '-V' || version_number::text)
);
create index ad_versions_based_on_idx on public.ad_versions (based_on);
create index ad_versions_created_by_idx on public.ad_versions (created_by);
create index ad_versions_updated_by_idx on public.ad_versions (updated_by);
create unique index ad_versions_one_published on public.ad_versions (namespace) where status = 'published';
create unique index ad_versions_one_draft on public.ad_versions (namespace) where status = 'draft';

create table public.ad_sections (
  id         uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.ad_versions (id) on delete cascade,
  code       text not null check (code ~ '^[A-Z]{2,6}[0-9]{2}$'),
  title      text not null check (char_length(title) between 3 and 120),
  position   integer not null check (position >= 1),
  unique (version_id, code),
  unique (version_id, position)
);

create table public.ad_questions (
  id         uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.ad_versions (id) on delete cascade,
  section_id uuid not null references public.ad_sections (id) on delete cascade,
  code       text not null check (code ~ '^[A-Z]{2,6}[0-9]{2}\.[0-9]{2}$'),
  prompt     text not null check (char_length(prompt) between 3 and 300),
  selection  text not null check (selection in ('single', 'multiple')),
  position   integer not null check (position >= 1),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (version_id, code)
);
create index ad_questions_section_idx on public.ad_questions (section_id, position);
create index ad_questions_created_by_idx on public.ad_questions (created_by);
create index ad_questions_updated_by_idx on public.ad_questions (updated_by);

create table public.ad_options (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.ad_questions (id) on delete cascade,
  code         text not null check (code ~ '^[A-Z]{2,6}[0-9]{2}\.[0-9]{2}\.[0-9]{2,3}$'),
  label        text not null check (char_length(label) between 1 and 120),
  position     integer not null check (position >= 1),
  is_other     boolean not null default false,
  is_exclusive boolean not null default false,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null,
  unique (question_id, code),
  unique (question_id, position)
);

create table public.ad_answers (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete restrict,
  version_id        uuid not null references public.ad_versions (id) on delete restrict,
  question_id       uuid not null references public.ad_questions (id) on delete restrict,
  status            text not null check (status in ('answered', 'skipped', 'cleared')),
  option_ids        uuid[] not null default '{}',
  other_text        text check (other_text is null or char_length(other_text) <= 200),
  first_answered_at timestamptz,
  last_modified_at  timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  created_by        uuid references auth.users (id) on delete set null,
  updated_at        timestamptz not null default now(),
  updated_by        uuid references auth.users (id) on delete set null,
  unique (user_id, question_id),
  check ((status = 'answered') = (cardinality(option_ids) > 0))
);
create index ad_answers_version_idx on public.ad_answers (version_id, user_id);
create index ad_answers_question_idx on public.ad_answers (question_id);
create index ad_answers_created_by_idx on public.ad_answers (created_by);
create index ad_answers_updated_by_idx on public.ad_answers (updated_by);

create table public.ad_progress (
  user_id           uuid not null references public.profiles (id) on delete restrict,
  version_id        uuid not null references public.ad_versions (id) on delete restrict,
  answered_count    integer not null check (answered_count >= 0),
  total_questions   integer not null check (total_questions >= 0),
  percent           numeric(5, 2) not null check (percent between 0 and 100),
  section_status    jsonb not null default '[]'::jsonb,
  first_response_at timestamptz,
  last_modified_at  timestamptz,
  updated_at        timestamptz not null default now(),
  primary key (user_id, version_id)
);

create index ad_options_created_by_idx on public.ad_options (created_by);
create index ad_options_updated_by_idx on public.ad_options (updated_by);
create index ad_progress_version_idx on public.ad_progress (version_id);

do $$
declare t text;
begin
  foreach t in array array['ad_versions', 'ad_sections', 'ad_questions', 'ad_options', 'ad_answers', 'ad_progress'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['ad_versions', 'ad_questions', 'ad_options', 'ad_answers'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function private.set_record_metadata()', t || '_metadata', t);
  end loop;
  foreach t in array array['ad_versions', 'ad_sections', 'ad_questions', 'ad_options'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t || '_audit', t);
  end loop;
end $$;

-- the export log now also records applicant profile exports
alter table public.data_export_log drop constraint data_export_log_kind_check;
alter table public.data_export_log add constraint data_export_log_kind_check check (kind in ('students', 'applicant_profiles'));


-- ---------------------------------------------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.ad_published_version() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.ad_versions where namespace = 'AD36' and status = 'published';
$$;

create or replace function private.ad_require_self() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not coalesce(private.has_permission('applicant_profile.self', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.ad_require(p_permission text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if not coalesce(private.has_permission(p_permission, null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
end;
$$;

-- Learners (Participant or Student) of the organisations where the caller may view applicant profiles.
create or replace function private.ad_readable_users(p_org uuid, p_permission text default 'applicant_profile.read')
returns table (user_id uuid, organisation_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct m.user_id, m.organisation_id
    from public.organisation_memberships m
   where m.status = 'active'
     and (p_org is null or m.organisation_id = p_org)
     and coalesce(private.has_permission(p_permission, m.organisation_id), false)
     and exists (select 1 from public.membership_roles mr join public.roles r on r.id = mr.role_id
                  where mr.membership_id = m.id and mr.status = 'active' and r.code in ('participant', 'student'));
$$;

-- Completion = answered questions / all questions x 100 (equal weight). Skipped, cleared and unanswered do not count.
create or replace function private.ad_compute_progress(p_user uuid, p_version uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with q as (
    select s.id as sid, s.code as scode, s.title as stitle, s.position as spos,
           count(qq.id) as total, count(qq.id) filter (where a.status = 'answered') as answered
      from public.ad_sections s
      join public.ad_questions qq on qq.section_id = s.id
      left join public.ad_answers a on a.question_id = qq.id and a.user_id = p_user
     where s.version_id = p_version
     group by s.id
  ), t as (select coalesce(sum(total), 0)::int as total, coalesce(sum(answered), 0)::int as answered from q)
  select jsonb_build_object(
           'answered', t.answered, 'total', t.total, 'remaining', t.total - t.answered,
           'percent', case when t.total = 0 then 0 else round(t.answered * 100.0 / t.total, 2) end,
           'sections', coalesce((select jsonb_agg(jsonb_build_object('code', scode, 'title', stitle, 'total', total, 'answered', answered,
                          'status', case when answered = 0 then 'not_started' when answered = total then 'complete' else 'in_progress' end)
                          order by spos) from q), '[]'::jsonb))
    from t;
$$;

create or replace function private.ad_refresh_progress(p_user uuid, p_version uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb; v_first timestamptz; v_last timestamptz;
begin
  v := private.ad_compute_progress(p_user, p_version);
  select min(first_answered_at), max(last_modified_at) into v_first, v_last
    from public.ad_answers where user_id = p_user and version_id = p_version;
  insert into public.ad_progress (user_id, version_id, answered_count, total_questions, percent, section_status, first_response_at, last_modified_at, updated_at)
  values (p_user, p_version, (v ->> 'answered')::int, (v ->> 'total')::int, (v ->> 'percent')::numeric, v -> 'sections', v_first, v_last, now())
  on conflict (user_id, version_id) do update
     set answered_count = excluded.answered_count, total_questions = excluded.total_questions, percent = excluded.percent,
         section_status = excluded.section_status, first_response_at = excluded.first_response_at,
         last_modified_at = excluded.last_modified_at, updated_at = now();
  return v || jsonb_build_object('first_response_at', v_first, 'last_modified_at', v_last);
end;
$$;

-- The first time a person meets a newer published version, their earlier answers are carried forward by question and
-- option code. Answers given under older versions stay exactly as they were.
create or replace function private.ad_ensure_current(p_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version(); v_old uuid;
begin
  if v_ver is null then return null; end if;
  if exists (select 1 from public.ad_progress where user_id = p_user and version_id = v_ver) then return v_ver; end if;
  select a.version_id into v_old
    from public.ad_answers a join public.ad_versions av on av.id = a.version_id
   where a.user_id = p_user and a.version_id <> v_ver and a.status = 'answered'
   order by av.version_number desc limit 1;
  if v_old is not null then
    insert into public.ad_answers (user_id, version_id, question_id, status, option_ids, other_text, first_answered_at, last_modified_at)
    select p_user, v_ver, nq.id, 'answered', mapped.ids, oa.other_text, oa.first_answered_at, oa.last_modified_at
      from public.ad_answers oa
      join public.ad_questions oq on oq.id = oa.question_id
      join public.ad_questions nq on nq.version_id = v_ver and nq.code = oq.code
      cross join lateral (
        select array_agg(n_o.id order by n_o.position) as ids
          from public.ad_options o_o join public.ad_options n_o on n_o.question_id = nq.id and n_o.code = o_o.code
         where o_o.id = any (oa.option_ids)) mapped
     where oa.user_id = p_user and oa.version_id = v_old and oa.status = 'answered' and mapped.ids is not null
       and (nq.selection = 'multiple' or cardinality(mapped.ids) = 1)
    on conflict (user_id, question_id) do nothing;
  end if;
  perform private.ad_refresh_progress(p_user, v_ver);
  return v_ver;
end;
$$;

create or replace function private.ad_version_json(p_version uuid, p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', v.id, 'code', v.code, 'name', v.name, 'status', v.status, 'version_number', v.version_number,
    'sections', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'code', s.code, 'title', s.title, 'position', s.position,
      'questions', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'code', q.code, 'prompt', q.prompt, 'selection', q.selection, 'position', q.position,
        'options', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'code', o.code, 'label', o.label, 'position', o.position,
                      'is_other', o.is_other, 'is_exclusive', o.is_exclusive) order by o.position)
                      from public.ad_options o where o.question_id = q.id), '[]'::jsonb),
        'answer', (select jsonb_build_object('status', a.status, 'option_ids', to_jsonb(a.option_ids), 'other_text', a.other_text, 'last_modified_at', a.last_modified_at)
                     from public.ad_answers a where a.question_id = q.id and a.user_id = p_user)
      ) order by q.position) from public.ad_questions q where q.section_id = s.id), '[]'::jsonb)
    ) order by s.position) from public.ad_sections s where s.version_id = v.id), '[]'::jsonb))
    from public.ad_versions v where v.id = p_version;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Applicant functions
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.ad_my_questionnaire() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid; v_prog jsonb;
begin
  perform private.ad_require_self();
  v_ver := private.ad_ensure_current(auth.uid());
  if v_ver is null then return jsonb_build_object('published', false); end if;
  v_prog := private.ad_refresh_progress(auth.uid(), v_ver);
  return jsonb_build_object('published', true, 'version', private.ad_version_json(v_ver, auth.uid()), 'progress', v_prog);
end;
$$;

create or replace function public.ad_my_progress() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid;
begin
  perform private.ad_require_self();
  v_ver := private.ad_ensure_current(auth.uid());
  if v_ver is null then return jsonb_build_object('published', false); end if;
  return jsonb_build_object('published', true) || private.ad_refresh_progress(auth.uid(), v_ver);
end;
$$;

create or replace function public.ad_save_answer(p_question_id uuid, p_option_ids uuid[], p_other_text text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_q public.ad_questions; v_ver uuid; v_ids uuid[]; v_n integer; v_excl integer; v_other boolean; v_text text;
begin
  perform private.ad_require_self();
  v_ver := private.ad_ensure_current(auth.uid());
  select * into v_q from public.ad_questions where id = p_question_id;
  if v_q.id is null or v_q.version_id is distinct from v_ver then
    raise exception 'This question is no longer part of the current questionnaire. Reload the page.' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(coalesce(p_option_ids, '{}')) as x;
  v_n := cardinality(v_ids);
  if v_n = 0 then raise exception 'Choose at least one answer, or skip the question' using errcode = '22023'; end if;
  if (select count(*) from public.ad_options where question_id = v_q.id and id = any (v_ids)) <> v_n then
    raise exception 'One of the answers does not belong to this question' using errcode = '22023';
  end if;
  if v_q.selection = 'single' and v_n <> 1 then raise exception 'Choose only one answer' using errcode = '22023'; end if;
  select count(*) filter (where is_exclusive), coalesce(bool_or(is_other), false) into v_excl, v_other
    from public.ad_options where id = any (v_ids);
  if v_excl > 0 and v_n > 1 then
    raise exception 'That answer cannot be combined with other answers' using errcode = '23514';
  end if;
  v_text := nullif(btrim(coalesce(p_other_text, '')), '');
  if v_text is not null and not v_other then v_text := null; end if;
  if v_text is not null and char_length(v_text) > 200 then
    raise exception 'Keep the description to 200 characters' using errcode = '22023';
  end if;
  insert into public.ad_answers (user_id, version_id, question_id, status, option_ids, other_text, first_answered_at, last_modified_at)
  values (auth.uid(), v_ver, v_q.id, 'answered', v_ids, v_text, now(), now())
  on conflict (user_id, question_id) do update
     set status = 'answered', option_ids = excluded.option_ids, other_text = excluded.other_text,
         first_answered_at = coalesce(public.ad_answers.first_answered_at, now()), last_modified_at = now();
  return private.ad_refresh_progress(auth.uid(), v_ver);
end;
$$;

-- Skipping leaves a question unanswered; it never removes an answer already given.
create or replace function public.ad_skip_question(p_question_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid;
begin
  perform private.ad_require_self();
  v_ver := private.ad_ensure_current(auth.uid());
  if not exists (select 1 from public.ad_questions where id = p_question_id and version_id = v_ver) then
    raise exception 'This question is no longer part of the current questionnaire. Reload the page.' using errcode = '22023';
  end if;
  insert into public.ad_answers (user_id, version_id, question_id, status, option_ids, last_modified_at)
  values (auth.uid(), v_ver, p_question_id, 'skipped', '{}', now())
  on conflict (user_id, question_id) do update set status = 'skipped', last_modified_at = now()
   where public.ad_answers.status <> 'answered';
  return private.ad_refresh_progress(auth.uid(), v_ver);
end;
$$;

create or replace function public.ad_clear_answer(p_question_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid;
begin
  perform private.ad_require_self();
  v_ver := private.ad_ensure_current(auth.uid());
  if not exists (select 1 from public.ad_questions where id = p_question_id and version_id = v_ver) then
    raise exception 'This question is no longer part of the current questionnaire. Reload the page.' using errcode = '22023';
  end if;
  update public.ad_answers set status = 'cleared', option_ids = '{}', other_text = null, last_modified_at = now()
   where user_id = auth.uid() and question_id = p_question_id and status = 'answered';
  return private.ad_refresh_progress(auth.uid(), v_ver);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Administrator functions: view, filter, compare, export (only learners of organisations where the caller holds the right)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.ad_overview(p_org uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version(); v_people integer; v_started integer; v_done integer; v_avg numeric; v_sections jsonb;
begin
  perform private.ad_require('applicant_profile.read');
  select count(*) into v_people from (select distinct user_id from private.ad_readable_users(p_org)) x;
  select count(*) filter (where ap.answered_count > 0), count(*) filter (where ap.percent >= 100), coalesce(round(avg(ap.percent) filter (where ap.answered_count > 0), 1), 0)
    into v_started, v_done, v_avg
    from (select distinct user_id from private.ad_readable_users(p_org)) ru
    join public.ad_progress ap on ap.user_id = ru.user_id and ap.version_id = v_ver;
  select coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'title', s.title,
           'started', (select count(distinct a.user_id) from public.ad_answers a join public.ad_questions q on q.id = a.question_id
                         where q.section_id = s.id and a.status = 'answered' and a.user_id in (select user_id from private.ad_readable_users(p_org))))
         order by s.position), '[]'::jsonb)
    into v_sections from public.ad_sections s where s.version_id = v_ver;
  return jsonb_build_object('published', v_ver is not null, 'applicants', v_people, 'started', coalesce(v_started, 0), 'completed', coalesce(v_done, 0),
                            'average_percent', coalesce(v_avg, 0), 'sections', v_sections);
end;
$$;

create or replace function public.ad_list_applicants(
  p_org uuid default null, p_search text default null, p_min numeric default null, p_max numeric default null,
  p_option_ids uuid[] default '{}', p_include_not_started boolean default false, p_limit integer default 50, p_offset integer default 0)
returns table (user_id uuid, stdp_id text, full_name text, organisation_name text, percent numeric, answered_count integer,
               total_questions integer, first_response_at timestamptz, last_modified_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version();
begin
  perform private.ad_require('applicant_profile.read');
  return query
  with people as (
    select ru.user_id as uid, min(o.name)::text as org_name
      from private.ad_readable_users(p_org) ru join public.organisations o on o.id = ru.organisation_id group by ru.user_id
  ), base as (
    select pe.uid, pr.stdp_id::text as sid, pr.full_name::text as fname, pe.org_name,
           coalesce(ap.percent, 0) as pct, coalesce(ap.answered_count, 0) as ans,
           coalesce(ap.total_questions, (select count(*)::integer from public.ad_questions where version_id = v_ver)) as tot,
           ap.first_response_at as first_at, ap.last_modified_at as last_at
      from people pe
      join public.profiles pr on pr.id = pe.uid
      left join public.ad_progress ap on ap.user_id = pe.uid and ap.version_id = v_ver
     where (p_include_not_started or coalesce(ap.answered_count, 0) > 0)
       and (p_search is null or btrim(p_search) = ''
            or position(lower(btrim(p_search)) in lower(pr.full_name)) > 0 or position(lower(btrim(p_search)) in lower(pr.stdp_id)) > 0)
       and (p_min is null or coalesce(ap.percent, 0) >= p_min)
       and (p_max is null or coalesce(ap.percent, 0) <= p_max)
       and not exists (
         select 1 from (select o.question_id as qid, array_agg(o.id) as ids from public.ad_options o where o.id = any (coalesce(p_option_ids, '{}')) group by o.question_id) w
          where not exists (select 1 from public.ad_answers a
                             where a.user_id = pe.uid and a.question_id = w.qid and a.status = 'answered' and a.option_ids && w.ids))
  )
  select b.uid, b.sid, b.fname, b.org_name, b.pct, b.ans, b.tot, b.first_at, b.last_at, count(*) over ()
    from base b order by b.fname, b.sid
   limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.ad_applicant_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version(); v_prof jsonb; v_orgs text[];
begin
  perform private.ad_require('applicant_profile.read');
  if not exists (select 1 from private.ad_readable_users(null) rr where rr.user_id = p_user) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select jsonb_build_object('id', pr.id, 'stdp_id', pr.stdp_id, 'full_name', pr.full_name) into v_prof from public.profiles pr where pr.id = p_user;
  select array_agg(distinct o.name order by o.name) into v_orgs from private.ad_readable_users(null) ru join public.organisations o on o.id = ru.organisation_id where ru.user_id = p_user;
  return jsonb_build_object(
    'profile', v_prof || jsonb_build_object('organisations', to_jsonb(coalesce(v_orgs, '{}'))),
    'progress', private.ad_compute_progress(p_user, v_ver) || (select jsonb_build_object('first_response_at', ap.first_response_at, 'last_modified_at', ap.last_modified_at)
                                                                from public.ad_progress ap where ap.user_id = p_user and ap.version_id = v_ver),
    'version', (select jsonb_build_object('code', code, 'name', name) from public.ad_versions where id = v_ver),
    'sections', coalesce((select jsonb_agg(jsonb_build_object('code', s.code, 'title', s.title,
        'questions', (select jsonb_agg(jsonb_build_object('code', q.code, 'prompt', q.prompt, 'selection', q.selection,
            'status', coalesce(a.status, 'unanswered'),
            'answers', coalesce((select jsonb_agg(o.label order by o.position) from public.ad_options o where o.id = any (a.option_ids)), '[]'::jsonb),
            'other_text', a.other_text, 'last_modified_at', a.last_modified_at) order by q.position)
          from public.ad_questions q left join public.ad_answers a on a.question_id = q.id and a.user_id = p_user where q.section_id = s.id)
      ) order by s.position) from public.ad_sections s where s.version_id = v_ver), '[]'::jsonb));
end;
$$;

-- How many applicants chose each option (own organisations only).
create or replace function public.ad_distribution(p_org uuid default null)
returns table (section_code text, question_code text, prompt text, option_code text, label text, selected_count bigint, answered_applicants bigint)
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version();
begin
  perform private.ad_require('applicant_profile.read');
  return query
  with ppl as (select distinct ru.user_id as uid from private.ad_readable_users(p_org) ru),
       ans as (select a.question_id as qid, a.option_ids as oids, a.user_id as uid from public.ad_answers a join ppl on ppl.uid = a.user_id where a.version_id = v_ver and a.status = 'answered')
  select s.code::text, q.code::text, q.prompt::text, o.code::text, o.label::text,
         (select count(*) from ans where ans.qid = q.id and o.id = any (ans.oids)),
         (select count(*) from ans where ans.qid = q.id)
    from public.ad_sections s join public.ad_questions q on q.section_id = s.id join public.ad_options o on o.question_id = q.id
   where s.version_id = v_ver order by s.position, q.position, o.position;
end;
$$;

-- People who share the most interests (section AD04) and abilities (section AD05) with the chosen applicant.
create or replace function public.ad_similar_applicants(p_user uuid, p_org uuid default null)
returns table (user_id uuid, stdp_id text, full_name text, shared_count bigint, shared_labels text[])
language plpgsql stable security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version();
begin
  perform private.ad_require('applicant_profile.read');
  if not exists (select 1 from private.ad_readable_users(p_org) rr where rr.user_id = p_user) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  with focus as (
    select a.question_id as qid, unnest(a.option_ids) as oid
      from public.ad_answers a join public.ad_questions q on q.id = a.question_id join public.ad_sections s on s.id = q.section_id
     where a.user_id = p_user and a.version_id = v_ver and a.status = 'answered' and s.code in ('AD04', 'AD05')),
  others as (
    select a.user_id as uid, a.question_id as qid, unnest(a.option_ids) as oid
      from public.ad_answers a where a.version_id = v_ver and a.status = 'answered' and a.user_id <> p_user
       and a.user_id in (select ru.user_id from private.ad_readable_users(p_org) ru))
  select o2.uid, pr.stdp_id::text, pr.full_name::text, count(*), array_agg(opt.label::text order by opt.label)
    from focus f join others o2 on o2.qid = f.qid and o2.oid = f.oid
    join public.ad_options opt on opt.id = f.oid
    join public.profiles pr on pr.id = o2.uid
   group by o2.uid, pr.stdp_id, pr.full_name
   order by count(*) desc, pr.full_name limit 25;
end;
$$;

create or replace function public.ad_export_responses(p_organisation_id uuid, p_format text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ver uuid := private.ad_published_version(); v_questions jsonb; v_rows jsonb; v_long jsonb; v_n integer;
begin
  perform private.ad_require('applicant_profile.export');
  if p_format not in ('xlsx', 'csv') then raise exception 'Unknown format' using errcode = '22023'; end if;
  if v_ver is null then raise exception 'No questionnaire is published' using errcode = '22023'; end if;
  if p_organisation_id is not null and not coalesce(private.has_permission('applicant_profile.export', p_organisation_id), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  drop table if exists pg_temp.ad_exp_people;
  create temporary table pg_temp.ad_exp_people on commit drop as
    select ru.user_id as uid, min(o.name)::text as org_name
      from private.ad_readable_users(p_organisation_id, 'applicant_profile.export') ru
      join public.organisations o on o.id = ru.organisation_id
      join public.ad_progress ap on ap.user_id = ru.user_id and ap.version_id = v_ver and ap.answered_count > 0
     group by ru.user_id;
  select coalesce(jsonb_agg(jsonb_build_object('code', q.code, 'prompt', q.prompt, 'section', s.title) order by s.position, q.position), '[]'::jsonb)
    into v_questions from public.ad_questions q join public.ad_sections s on s.id = q.section_id where s.version_id = v_ver;
  select coalesce(jsonb_agg(jsonb_build_object(
           'start_id', pr.stdp_id, 'full_name', pr.full_name, 'organisation', e.org_name, 'questionnaire_version', v.code,
           'completion_percent', ap.percent, 'answered', ap.answered_count, 'total_questions', ap.total_questions,
           'first_response', ap.first_response_at::date, 'last_modified', ap.last_modified_at::date,
           'answers', coalesce((select jsonb_object_agg(q.code,
                         (select string_agg(o.label, '; ' order by o.position) from public.ad_options o where o.id = any (a.option_ids))
                         || coalesce(' (' || a.other_text || ')', ''))
                         from public.ad_answers a join public.ad_questions q on q.id = a.question_id where a.user_id = e.uid and a.version_id = v_ver and a.status = 'answered'), '{}'::jsonb)
         ) order by e.org_name, pr.full_name), '[]'::jsonb)
    into v_rows
    from pg_temp.ad_exp_people e join public.profiles pr on pr.id = e.uid
    join public.ad_progress ap on ap.user_id = e.uid and ap.version_id = v_ver
    join public.ad_versions v on v.id = v_ver;
  select coalesce(jsonb_agg(jsonb_build_object('start_id', pr.stdp_id, 'section', s.code, 'question', q.code, 'option', o.code, 'answer', o.label, 'other_text', a.other_text)
         order by pr.stdp_id, q.code, o.position), '[]'::jsonb)
    into v_long
    from pg_temp.ad_exp_people e join public.profiles pr on pr.id = e.uid
    join public.ad_answers a on a.user_id = e.uid and a.version_id = v_ver and a.status = 'answered'
    join public.ad_questions q on q.id = a.question_id join public.ad_sections s on s.id = q.section_id
    join public.ad_options o on o.id = any (a.option_ids);
  v_n := jsonb_array_length(v_rows);
  insert into public.data_export_log (actor_id, organisation_id, kind, format, row_count)
  values (auth.uid(), p_organisation_id, 'applicant_profiles', p_format, v_n);
  return jsonb_build_object('questions', v_questions, 'applicants', v_rows, 'answers', v_long);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Version management (wording and options). Edits happen on a draft; publishing retires the old version, keeps it, and
-- carries every person's answers across by question and option code.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.ad_list_versions()
returns table (id uuid, code text, name text, status text, version_number integer, published_at timestamptz, answer_rows bigint, applicants bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false)
     or not (coalesce(private.has_permission('applicant_profile.manage', null), false) or coalesce(private.has_permission('applicant_profile.read', null), false)) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  select v.id, v.code::text, v.name::text, v.status::text, v.version_number, v.published_at,
         (select count(*) from public.ad_answers a where a.version_id = v.id and a.status = 'answered'),
         (select count(distinct a.user_id) from public.ad_answers a where a.version_id = v.id and a.status = 'answered')
    from public.ad_versions v where v.namespace = 'AD36' order by v.version_number desc;
end;
$$;

create or replace function public.ad_get_version(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false)
     or not (coalesce(private.has_permission('applicant_profile.manage', null), false) or coalesce(private.has_permission('applicant_profile.read', null), false)) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return private.ad_version_json(p_version, null);
end;
$$;

create or replace function public.ad_create_draft_version(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_base public.ad_versions; v_next integer; v_new uuid;
begin
  perform private.ad_require('applicant_profile.manage');
  if char_length(btrim(coalesce(p_name, ''))) < 3 then raise exception 'Give the new version a name of at least 3 characters' using errcode = '22023'; end if;
  if exists (select 1 from public.ad_versions where namespace = 'AD36' and status = 'draft') then
    raise exception 'A draft already exists. Publish or discard it first' using errcode = '23505';
  end if;
  select * into v_base from public.ad_versions where namespace = 'AD36' and status = 'published';
  if v_base.id is null then raise exception 'No published version to copy' using errcode = 'P0002'; end if;
  select max(version_number) + 1 into v_next from public.ad_versions where namespace = 'AD36';
  insert into public.ad_versions (namespace, version_number, code, name, status, based_on)
  values ('AD36', v_next, 'AD36-V' || v_next, btrim(p_name), 'draft', v_base.id) returning id into v_new;
  insert into public.ad_sections (version_id, code, title, position)
  select v_new, code, title, position from public.ad_sections where version_id = v_base.id;
  insert into public.ad_questions (version_id, section_id, code, prompt, selection, position)
  select v_new, ns.id, q.code, q.prompt, q.selection, q.position
    from public.ad_questions q join public.ad_sections os on os.id = q.section_id
    join public.ad_sections ns on ns.version_id = v_new and ns.code = os.code
   where q.version_id = v_base.id;
  insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
  select nq.id, o.code, o.label, o.position, o.is_other, o.is_exclusive
    from public.ad_options o join public.ad_questions oq on oq.id = o.question_id
    join public.ad_questions nq on nq.version_id = v_new and nq.code = oq.code
   where oq.version_id = v_base.id;
  return v_new;
end;
$$;

create or replace function private.ad_draft_question(p_question uuid) returns public.ad_questions
language plpgsql stable security definer set search_path = '' as $$
declare v_q public.ad_questions;
begin
  perform private.ad_require('applicant_profile.manage');
  select q.* into v_q from public.ad_questions q join public.ad_versions v on v.id = q.version_id where q.id = p_question and v.status = 'draft';
  if v_q.id is null then raise exception 'Only a draft version can be changed' using errcode = '23514'; end if;
  return v_q;
end;
$$;

create or replace function public.ad_update_question_prompt(p_question_id uuid, p_prompt text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_q public.ad_questions;
begin
  v_q := private.ad_draft_question(p_question_id);
  if char_length(btrim(coalesce(p_prompt, ''))) not between 3 and 300 then raise exception 'The question needs 3 to 300 characters' using errcode = '22023'; end if;
  update public.ad_questions set prompt = btrim(p_prompt) where id = v_q.id;
end;
$$;

create or replace function public.ad_update_option_label(p_option_id uuid, p_label text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.ad_options;
begin
  select * into v_o from public.ad_options where id = p_option_id;
  if v_o.id is null then raise exception 'Option not found' using errcode = 'P0002'; end if;
  perform private.ad_draft_question(v_o.question_id);
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 120 then raise exception 'The answer needs 1 to 120 characters' using errcode = '22023'; end if;
  if exists (select 1 from public.ad_options where question_id = v_o.question_id and id <> v_o.id and lower(label) = lower(btrim(p_label))) then
    raise exception 'Another answer already has that wording' using errcode = '23505';
  end if;
  update public.ad_options set label = btrim(p_label) where id = v_o.id;
end;
$$;

create or replace function public.ad_add_option(p_question_id uuid, p_label text, p_is_other boolean default false, p_is_exclusive boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_q public.ad_questions; v_n integer; v_pos integer; v_id uuid;
begin
  v_q := private.ad_draft_question(p_question_id);
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 120 then raise exception 'The answer needs 1 to 120 characters' using errcode = '22023'; end if;
  if exists (select 1 from public.ad_options where question_id = v_q.id and lower(label) = lower(btrim(p_label))) then
    raise exception 'Another answer already has that wording' using errcode = '23505';
  end if;
  if coalesce(p_is_exclusive, false) and v_q.selection = 'single' then raise exception 'A single-choice question needs no exclusive answer' using errcode = '23514'; end if;
  if coalesce(p_is_other, false) and exists (select 1 from public.ad_options where question_id = v_q.id and is_other) then
    raise exception 'The question already has an Other answer' using errcode = '23505';
  end if;
  select coalesce(max(split_part(code, '.', 3)::integer), 0) + 1, coalesce(max(position), 0) + 1 into v_n, v_pos from public.ad_options where question_id = v_q.id;
  insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
  values (v_q.id, v_q.code || '.' || lpad(v_n::text, 2, '0'), btrim(p_label), v_pos, coalesce(p_is_other, false), coalesce(p_is_exclusive, false)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.ad_remove_option(p_option_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_o public.ad_options;
begin
  select * into v_o from public.ad_options where id = p_option_id;
  if v_o.id is null then raise exception 'Option not found' using errcode = 'P0002'; end if;
  perform private.ad_draft_question(v_o.question_id);
  if (select count(*) from public.ad_options where question_id = v_o.question_id) <= 2 then
    raise exception 'A question needs at least two answers' using errcode = '23514';
  end if;
  delete from public.ad_options where id = v_o.id;
end;
$$;

create or replace function public.ad_publish_version(p_version uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_v public.ad_versions; v_u uuid;
begin
  perform private.ad_require('applicant_profile.manage');
  select * into v_v from public.ad_versions where id = p_version for update;
  if v_v.id is null or v_v.status <> 'draft' then raise exception 'Only a draft can be published' using errcode = '23514'; end if;
  if exists (select 1 from public.ad_questions q where q.version_id = v_v.id and (select count(*) from public.ad_options o where o.question_id = q.id) < 2) then
    raise exception 'Every question needs at least two answers' using errcode = '23514';
  end if;
  update public.ad_versions set status = 'retired', retired_at = now() where namespace = v_v.namespace and status = 'published';
  update public.ad_versions set status = 'published', published_at = now() where id = v_v.id;
  for v_u in select distinct user_id from public.ad_answers where version_id <> v_v.id loop
    perform private.ad_ensure_current(v_u);
  end loop;
  return v_v.code;
end;
$$;

create or replace function public.ad_discard_draft(p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.ad_require('applicant_profile.manage');
  if not exists (select 1 from public.ad_versions where id = p_version and status = 'draft') then
    raise exception 'Only a draft can be discarded' using errcode = '23514';
  end if;
  delete from public.ad_versions where id = p_version and status = 'draft';
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'private.ad_published_version()', 'private.ad_require_self()', 'private.ad_require(text)', 'private.ad_readable_users(uuid, text)',
    'private.ad_compute_progress(uuid, uuid)', 'private.ad_refresh_progress(uuid, uuid)', 'private.ad_ensure_current(uuid)',
    'private.ad_version_json(uuid, uuid)', 'private.ad_draft_question(uuid)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'public.ad_my_questionnaire()', 'public.ad_my_progress()', 'public.ad_save_answer(uuid, uuid[], text)', 'public.ad_skip_question(uuid)',
    'public.ad_clear_answer(uuid)', 'public.ad_overview(uuid)', 'public.ad_list_applicants(uuid, text, numeric, numeric, uuid[], boolean, integer, integer)',
    'public.ad_applicant_detail(uuid)', 'public.ad_distribution(uuid)', 'public.ad_similar_applicants(uuid, uuid)', 'public.ad_export_responses(uuid, text)',
    'public.ad_list_versions()', 'public.ad_get_version(uuid)', 'public.ad_create_draft_version(text)', 'public.ad_update_question_prompt(uuid, text)',
    'public.ad_update_option_label(uuid, text)', 'public.ad_add_option(uuid, text, boolean, boolean)', 'public.ad_remove_option(uuid)',
    'public.ad_publish_version(uuid)', 'public.ad_discard_draft(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;


-- ---------------------------------------------------------------------------------------------------------------
-- Seed: version AD36-V1, the 8 sections and 36 questions of the handover with their 225 answer options
-- ---------------------------------------------------------------------------------------------------------------
insert into public.ad_versions (namespace, version_number, code, name, status, published_at)
values ('AD36', 1, 'AD36-V1', 'Know Yourself, first version (36 questions)', 'published', now());

insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD01', 'Who Are You?', 1);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD02', 'What Would You Like to Achieve?', 2);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD03', 'Who Do You Know?', 3);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD04', 'What Do You Enjoy Doing?', 4);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD05', 'What Can You Already Do?', 5);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD06', 'How Would You Like to Work?', 6);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD07', 'What Resources Do You Have?', 7);
insert into public.ad_sections (version_id, code, title, position) values ((select id from public.ad_versions where code = 'AD36-V1'), 'AD08', 'How Would You Like to Grow?', 8);

insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01'), 'AD01.01', 'What is your educational status?', 'single', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01'), 'AD01.02', 'What is your educational background?', 'multiple', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01'), 'AD01.03', 'What is your present occupation?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01'), 'AD01.04', 'Do you have professional qualifications?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01'), 'AD01.05', 'How much work experience do you have?', 'single', 5);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02'), 'AD02.01', 'Why have you joined START?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02'), 'AD02.02', 'How would you like to participate?', 'single', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02'), 'AD02.03', 'What monthly freelance income would you aspire to earn?', 'single', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03'), 'AD03.01', 'With whom do you have good connectivity?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03'), 'AD03.02', 'Where is your network spread?', 'multiple', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03'), 'AD03.03', 'How strong are your relationships?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03'), 'AD03.04', 'Would you like to develop new relationships?', 'single', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04'), 'AD04.01', 'What type of work do you enjoy?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04'), 'AD04.02', 'Which activities interest you?', 'multiple', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04'), 'AD04.03', 'What are your natural strengths?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04'), 'AD04.04', 'Which activities would you prefer to avoid?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05'), 'AD05.01', 'Which subjects do you understand?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05'), 'AD05.02', 'Which activities can you perform?', 'multiple', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05'), 'AD05.03', 'Which digital applications can you use?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05'), 'AD05.04', 'Which languages can you use professionally?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05'), 'AD05.05', 'How independently can you work?', 'single', 5);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06'), 'AD06.01', 'How much time can you contribute?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06'), 'AD06.02', 'From where would you prefer to work?', 'multiple', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06'), 'AD06.03', 'Where are you willing to work?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06'), 'AD06.04', 'How would you prefer to work?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06'), 'AD06.05', 'What type of assignments would you prefer?', 'multiple', 5);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07'), 'AD07.01', 'Which devices do you have?', 'multiple', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07'), 'AD07.02', 'Do you have reliable internet access?', 'single', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07'), 'AD07.03', 'What working facilities do you have?', 'multiple', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07'), 'AD07.04', 'What transportation facilities do you have?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07'), 'AD07.05', 'Do you have an existing professional team?', 'single', 5);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08'), 'AD08.01', 'Are you willing to learn new skills?', 'single', 1);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08'), 'AD08.02', 'How much time can you devote to learning?', 'single', 2);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08'), 'AD08.03', 'How would you prefer to learn?', 'single', 3);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08'), 'AD08.04', 'How would you like to grow professionally?', 'multiple', 4);
insert into public.ad_questions (version_id, section_id, code, prompt, selection, position) values ((select id from public.ad_versions where code = 'AD36-V1'), (select id from public.ad_sections where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08'), 'AD08.05', 'When would you like to start earning?', 'single', 5);

insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01.01'), v.*
  from (values ('AD01.01.01', 'Undergraduate', 1, false, false), ('AD01.01.02', 'Graduate', 2, false, false), ('AD01.01.03', 'Postgraduate', 3, false, false), ('AD01.01.04', 'Professional', 4, false, false), ('AD01.01.05', 'Diploma holder', 5, false, false), ('AD01.01.06', 'Other', 6, true, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01.02'), v.*
  from (values ('AD01.02.01', 'Commerce', 1, false, false), ('AD01.02.02', 'Management', 2, false, false), ('AD01.02.03', 'Finance', 3, false, false), ('AD01.02.04', 'Law', 4, false, false), ('AD01.02.05', 'Engineering', 5, false, false), ('AD01.02.06', 'IT', 6, false, false), ('AD01.02.07', 'Science', 7, false, false), ('AD01.02.08', 'Arts', 8, false, false), ('AD01.02.09', 'Other', 9, true, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01.03'), v.*
  from (values ('AD01.03.01', 'Student', 1, false, false), ('AD01.03.02', 'Job seeker', 2, false, false), ('AD01.03.03', 'Employee', 3, false, false), ('AD01.03.04', 'Freelancer', 4, false, false), ('AD01.03.05', 'Professional practitioner', 5, false, false), ('AD01.03.06', 'Business owner', 6, false, false), ('AD01.03.07', 'Homemaker', 7, false, false), ('AD01.03.08', 'Retired', 8, false, false), ('AD01.03.09', 'Other', 9, true, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01.04'), v.*
  from (values ('AD01.04.01', 'CA', 1, false, false), ('AD01.04.02', 'CS', 2, false, false), ('AD01.04.03', 'CMA', 3, false, false), ('AD01.04.04', 'CFA', 4, false, false), ('AD01.04.05', 'CPA', 5, false, false), ('AD01.04.06', 'ACCA', 6, false, false), ('AD01.04.07', 'Other', 7, true, false), ('AD01.04.08', 'Pursuing', 8, false, false), ('AD01.04.09', 'None', 9, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD01.05'), v.*
  from (values ('AD01.05.01', 'None', 1, false, false), ('AD01.05.02', 'Less than 1 year', 2, false, false), ('AD01.05.03', '1–3 years', 3, false, false), ('AD01.05.04', '3–5 years', 4, false, false), ('AD01.05.05', '5–10 years', 5, false, false), ('AD01.05.06', 'Above 10 years', 6, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02.01'), v.*
  from (values ('AD02.01.01', 'Start earning', 1, false, false), ('AD02.01.02', 'Earn while studying', 2, false, false), ('AD02.01.03', 'Find a job', 3, false, false), ('AD02.01.04', 'Additional income', 4, false, false), ('AD02.01.05', 'Career advancement', 5, false, false), ('AD02.01.06', 'Explore opportunities', 6, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02.02'), v.*
  from (values ('AD02.02.01', 'Full-time employment', 1, false, false), ('AD02.02.02', 'Freelancing', 2, false, false), ('AD02.02.03', 'Both', 3, false, false), ('AD02.02.04', 'Independent professional practice', 4, false, false), ('AD02.02.05', 'Business development', 5, false, false), ('AD02.02.06', 'Undecided', 6, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD02.03'), v.*
  from (values ('AD02.03.01', 'Up to ₹5,000', 1, false, false), ('AD02.03.02', '₹5,001–10,000', 2, false, false), ('AD02.03.03', '₹10,001–25,000', 3, false, false), ('AD02.03.04', '₹25,001–50,000', 4, false, false), ('AD02.03.05', 'Above ₹50,000', 5, false, false), ('AD02.03.06', 'Undecided', 6, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03.01'), v.*
  from (values ('AD03.01.01', 'Business owners', 1, false, false), ('AD03.01.02', 'Industrialists', 2, false, false), ('AD03.01.03', 'Investors', 3, false, false), ('AD03.01.04', 'NRIs', 4, false, false), ('AD03.01.05', 'Professionals', 5, false, false), ('AD03.01.06', 'Bankers', 6, false, false), ('AD03.01.07', 'Educational institutions', 7, false, false), ('AD03.01.08', 'Government institutions', 8, false, false), ('AD03.01.09', 'Industry associations', 9, false, false), ('AD03.01.10', 'Social communities', 10, false, false), ('AD03.01.11', 'Limited network', 11, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03.02'), v.*
  from (values ('AD03.02.01', 'Local area', 1, false, false), ('AD03.02.02', 'City', 2, false, false), ('AD03.02.03', 'District', 3, false, false), ('AD03.02.04', 'State', 4, false, false), ('AD03.02.05', 'Across India', 5, false, false), ('AD03.02.06', 'Internationally', 6, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03.03'), v.*
  from (values ('AD03.03.01', 'Personal relationships', 1, false, false), ('AD03.03.02', 'Professional relationships', 2, false, false), ('AD03.03.03', 'Regular communication', 3, false, false), ('AD03.03.04', 'Can arrange introductions', 4, false, false), ('AD03.03.05', 'Indirect connections', 5, false, false), ('AD03.03.06', 'Limited connectivity', 6, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD03.04'), v.*
  from (values ('AD03.04.01', 'Yes, with guidance', 1, false, false), ('AD03.04.02', 'Prefer existing relationships', 2, false, false), ('AD03.04.03', 'Not interested', 3, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04.01'), v.*
  from (values ('AD04.01.01', 'Front-office', 1, false, false), ('AD04.01.02', 'Desk work', 2, false, false), ('AD04.01.03', 'Travelling', 3, false, false), ('AD04.01.04', 'Meeting people', 4, false, false), ('AD04.01.05', 'Technical work', 5, false, false), ('AD04.01.06', 'Creative work', 6, false, false), ('AD04.01.07', 'Management', 7, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04.02'), v.*
  from (values ('AD04.02.01', 'Business development', 1, false, false), ('AD04.02.02', 'Research', 2, false, false), ('AD04.02.03', 'Accounting', 3, false, false), ('AD04.02.04', 'Technology', 4, false, false), ('AD04.02.05', 'Writing', 5, false, false), ('AD04.02.06', 'Teaching', 6, false, false), ('AD04.02.07', 'Marketing', 7, false, false), ('AD04.02.08', 'Coordination', 8, false, false), ('AD04.02.09', 'Administration', 9, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04.03'), v.*
  from (values ('AD04.03.01', 'Communication', 1, false, false), ('AD04.03.02', 'Relationship building', 2, false, false), ('AD04.03.03', 'Numerical ability', 3, false, false), ('AD04.03.04', 'Creativity', 4, false, false), ('AD04.03.05', 'Logical thinking', 5, false, false), ('AD04.03.06', 'Organisation', 6, false, false), ('AD04.03.07', 'Leadership', 7, false, false), ('AD04.03.08', 'Attention to detail', 8, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD04.04'), v.*
  from (values ('AD04.04.01', 'Travelling', 1, false, false), ('AD04.04.02', 'Calling', 2, false, false), ('AD04.04.03', 'Meeting people', 3, false, false), ('AD04.04.04', 'Sales', 4, false, false), ('AD04.04.05', 'Computer work', 5, false, false), ('AD04.04.06', 'Numerical work', 6, false, false), ('AD04.04.07', 'Writing', 7, false, false), ('AD04.04.08', 'Managing people', 8, false, false), ('AD04.04.09', 'None', 9, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05.01'), v.*
  from (values ('AD05.01.01', 'Accounting', 1, false, false), ('AD05.01.02', 'Finance', 2, false, false), ('AD05.01.03', 'Banking', 3, false, false), ('AD05.01.04', 'Investments', 4, false, false), ('AD05.01.05', 'Taxation', 5, false, false), ('AD05.01.06', 'Business', 6, false, false), ('AD05.01.07', 'Law', 7, false, false), ('AD05.01.08', 'Marketing', 8, false, false), ('AD05.01.09', 'Technology', 9, false, false), ('AD05.01.10', 'Other', 10, true, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05.02'), v.*
  from (values ('AD05.02.01', 'Research', 1, false, false), ('AD05.02.02', 'Documentation', 2, false, false), ('AD05.02.03', 'Accounting', 3, false, false), ('AD05.02.04', 'Communication', 4, false, false), ('AD05.02.05', 'Business development', 5, false, false), ('AD05.02.06', 'Administration', 6, false, false), ('AD05.02.07', 'Design', 7, false, false), ('AD05.02.08', 'Teaching', 8, false, false), ('AD05.02.09', 'Technical work', 9, false, false), ('AD05.02.10', 'Management', 10, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05.03'), v.*
  from (values ('AD05.03.01', 'Smartphone apps', 1, false, false), ('AD05.03.02', 'Word', 2, false, false), ('AD05.03.03', 'Excel', 3, false, false), ('AD05.03.04', 'PowerPoint', 4, false, false), ('AD05.03.05', 'Google Workspace', 5, false, false), ('AD05.03.06', 'Accounting software', 6, false, false), ('AD05.03.07', 'Specialised software', 7, false, false), ('AD05.03.08', 'Basic computer use', 8, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05.04'), v.*
  from (values ('AD05.04.01', 'Gujarati', 1, false, false), ('AD05.04.02', 'Hindi', 2, false, false), ('AD05.04.03', 'English', 3, false, false), ('AD05.04.04', 'Other Indian languages', 4, false, false), ('AD05.04.05', 'Foreign languages', 5, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD05.05'), v.*
  from (values ('AD05.05.01', 'Require training', 1, false, false), ('AD05.05.02', 'Require guidance', 2, false, false), ('AD05.05.03', 'Use standard instructions', 3, false, false), ('AD05.05.04', 'Work independently', 4, false, false), ('AD05.05.05', 'Supervise others', 5, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06.01'), v.*
  from (values ('AD06.01.01', 'Less than 1 hour daily', 1, false, false), ('AD06.01.02', '1–2 hours', 2, false, false), ('AD06.01.03', '2–4 hours', 3, false, false), ('AD06.01.04', 'Above 4 hours', 4, false, false), ('AD06.01.05', 'Full-time', 5, false, false), ('AD06.01.06', 'Weekends', 6, false, false), ('AD06.01.07', 'Flexible', 7, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06.02'), v.*
  from (values ('AD06.02.01', 'Home', 1, false, false), ('AD06.02.02', 'Office', 2, false, false), ('AD06.02.03', 'Client location', 3, false, false), ('AD06.02.04', 'Fieldwork', 4, false, false), ('AD06.02.05', 'Flexible', 5, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06.03'), v.*
  from (values ('AD06.03.01', 'Local area', 1, false, false), ('AD06.03.02', 'District', 2, false, false), ('AD06.03.03', 'State', 3, false, false), ('AD06.03.04', 'Across India', 4, false, false), ('AD06.03.05', 'Internationally', 5, false, false), ('AD06.03.06', 'Remote only', 6, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06.04'), v.*
  from (values ('AD06.04.01', 'Independently', 1, false, false), ('AD06.04.02', 'In a team', 2, false, false), ('AD06.04.03', 'Under guidance', 3, false, false), ('AD06.04.04', 'Manage a team', 4, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD06.05'), v.*
  from (values ('AD06.05.01', 'Short assignments', 1, false, false), ('AD06.05.02', 'Recurring assignments', 2, false, false), ('AD06.05.03', 'Long-term projects', 3, false, false), ('AD06.05.04', 'Flexible assignments', 4, false, false), ('AD06.05.05', 'Full-time employment', 5, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07.01'), v.*
  from (values ('AD07.01.01', 'Smartphone', 1, false, false), ('AD07.01.02', 'Laptop', 2, false, false), ('AD07.01.03', 'Desktop', 3, false, false), ('AD07.01.04', 'Tablet', 4, false, false), ('AD07.01.05', 'None', 5, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07.02'), v.*
  from (values ('AD07.02.01', 'Yes', 1, false, false), ('AD07.02.02', 'Limited', 2, false, false), ('AD07.02.03', 'No', 3, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07.03'), v.*
  from (values ('AD07.03.01', 'Home workspace', 1, false, false), ('AD07.03.02', 'Own office', 2, false, false), ('AD07.03.03', 'Shared office', 3, false, false), ('AD07.03.04', 'Business premises', 4, false, false), ('AD07.03.05', 'None', 5, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07.04'), v.*
  from (values ('AD07.04.01', 'Two-wheeler', 1, false, false), ('AD07.04.02', 'Car', 2, false, false), ('AD07.04.03', 'Public transport', 3, false, false), ('AD07.04.04', 'Other', 4, true, false), ('AD07.04.05', 'None', 5, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD07.05'), v.*
  from (values ('AD07.05.01', 'Work independently', 1, false, false), ('AD07.05.02', '2–5 people', 2, false, false), ('AD07.05.03', '6–10 people', 3, false, false), ('AD07.05.04', 'Above 10 people', 4, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08.01'), v.*
  from (values ('AD08.01.01', 'Yes', 1, false, false), ('AD08.01.02', 'Only relevant skills', 2, false, false), ('AD08.01.03', 'Prefer existing skills', 3, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08.02'), v.*
  from (values ('AD08.02.01', '30 minutes daily', 1, false, false), ('AD08.02.02', '1 hour', 2, false, false), ('AD08.02.03', '2 hours', 3, false, false), ('AD08.02.04', 'Flexible', 4, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08.03'), v.*
  from (values ('AD08.03.01', 'Reading', 1, false, false), ('AD08.03.02', 'Videos', 2, false, false), ('AD08.03.03', 'Online training', 3, false, false), ('AD08.03.04', 'Practical training', 4, false, false), ('AD08.03.05', 'Combination', 5, false, false)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08.04'), v.*
  from (values ('AD08.04.01', 'Freelancer', 1, false, false), ('AD08.04.02', 'Employee', 2, false, false), ('AD08.04.03', 'Independent professional', 3, false, false), ('AD08.04.04', 'Team leader', 4, false, false), ('AD08.04.05', 'Business owner', 5, false, false), ('AD08.04.06', 'Undecided', 6, false, true)) as v(code, label, position, is_other, is_exclusive);
insert into public.ad_options (question_id, code, label, position, is_other, is_exclusive)
select (select id from public.ad_questions where version_id = (select id from public.ad_versions where code = 'AD36-V1') and code = 'AD08.05'), v.*
  from (values ('AD08.05.01', 'Immediately', 1, false, false), ('AD08.05.02', 'After short training', 2, false, false), ('AD08.05.03', 'After specialised training', 3, false, false), ('AD08.05.04', 'Whenever suitable opportunities arise', 4, false, false)) as v(code, label, position, is_other, is_exclusive);
