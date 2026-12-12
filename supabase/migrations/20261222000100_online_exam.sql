-- =============================================================================
-- STDP Migration 0022 — Online MCQ exam inside Assessments (M08), Phase 13
-- PROPOSED DESIGN PD-08.2 (Project Authority instruction of 12 Dec 2026), extending PD-08.
--   PD-08.2a an assessment can carry multiple-choice questions (2-6 options, exactly one correct, marks per question)
--   PD-08.2b the answer key never reaches a participant before they submit: option rows expose no is_correct column
--            and questions expose no explanation; the key is read only through RPCs
--   PD-08.2c one attempt per enrolment per assessment; an optional time limit is enforced by the server; an expired
--            attempt is scored with the answers saved so far
--   PD-08.2d scoring is done by the database; the result is scaled to the assessment's maximum score and written as
--            the normal assessment result (so certification rules are unchanged). It is marked "Auto-scored" and its
--            assessor is the participant's own account because no human recorded it
--   PD-08.2e questions cannot be replaced once any attempt exists; a retake needs an assessor to void the attempt
-- =============================================================================
create type public.exam_attempt_status as enum ('in_progress', 'submitted', 'voided');

alter table public.assessments
  add column duration_minutes smallint check (duration_minutes is null or duration_minutes between 1 and 600);
grant insert (duration_minutes) on public.assessments to authenticated;
grant update (duration_minutes) on public.assessments to authenticated;

create table public.assessment_questions (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments (id) on delete restrict,
  sequence      smallint not null check (sequence >= 1),
  prompt        text not null check (char_length(btrim(prompt)) between 1 and 2000),
  explanation   text check (explanation is null or char_length(explanation) <= 2000),
  marks         numeric(5, 2) not null default 1 check (marks > 0),
  status        public.record_status not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  updated_by    uuid references auth.users (id) on delete set null
);
create unique index assessment_questions_seq_uk on public.assessment_questions (assessment_id, sequence) where status = 'active';
create index assessment_questions_assessment_idx on public.assessment_questions (assessment_id);
create index assessment_questions_created_by_idx on public.assessment_questions (created_by);
create index assessment_questions_updated_by_idx on public.assessment_questions (updated_by);

create table public.assessment_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.assessment_questions (id) on delete restrict,
  sequence    smallint not null check (sequence between 1 and 6),
  option_text text not null check (char_length(btrim(option_text)) between 1 and 500),
  is_correct  boolean not null default false,
  unique (question_id, sequence)
);
create index assessment_options_question_idx on public.assessment_options (question_id);

create table public.exam_attempts (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.assessments (id) on delete restrict,
  enrolment_id    uuid not null references public.enrolments (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.exam_attempt_status not null default 'in_progress',
  started_at      timestamptz not null default now(),
  expires_at      timestamptz,
  submitted_at    timestamptz,
  raw_score       numeric(7, 2),
  total_marks     numeric(7, 2),
  result_id       uuid references public.assessment_results (id) on delete restrict,
  voided_by       uuid references auth.users (id) on delete restrict,
  voided_at       timestamptz,
  void_reason     text
);
create unique index exam_attempts_open_uk on public.exam_attempts (assessment_id, enrolment_id) where status <> 'voided';
create index exam_attempts_assessment_idx on public.exam_attempts (assessment_id);
create index exam_attempts_enrolment_idx on public.exam_attempts (enrolment_id);
create index exam_attempts_participant_idx on public.exam_attempts (participant_id);
create index exam_attempts_org_idx on public.exam_attempts (organisation_id);
create index exam_attempts_result_idx on public.exam_attempts (result_id);
create index exam_attempts_voided_by_idx on public.exam_attempts (voided_by);

create table public.exam_answers (
  attempt_id  uuid not null references public.exam_attempts (id) on delete restrict,
  question_id uuid not null references public.assessment_questions (id) on delete restrict,
  option_id   uuid not null references public.assessment_options (id) on delete restrict,
  answered_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);
create index exam_answers_question_idx on public.exam_answers (question_id);
create index exam_answers_option_idx on public.exam_answers (option_id);

create trigger assessment_questions_metadata before insert or update on public.assessment_questions for each row execute function private.set_record_metadata();
create trigger assessment_questions_audit after insert or update or delete on public.assessment_questions for each row execute function private.audit_row_change();
create trigger exam_attempts_audit after insert or update or delete on public.exam_attempts for each row execute function private.audit_row_change();

-- ------------------------------------------------------------- RLS + grants
revoke all on public.assessment_questions, public.assessment_options, public.exam_attempts, public.exam_answers from anon, authenticated;
-- column-level: the answer key (is_correct) and the explanation are NOT readable through the table API
grant select (id, assessment_id, sequence, prompt, marks, status) on public.assessment_questions to authenticated;
grant select (id, question_id, sequence, option_text) on public.assessment_options to authenticated;
grant select on public.exam_attempts, public.exam_answers to authenticated;
alter table public.assessment_questions enable row level security;
alter table public.assessment_options enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_answers enable row level security;

create policy assessment_questions_select on public.assessment_questions for select to authenticated
  using (private.has_permission('assessment.manage', null)
         or (status = 'active' and exists (
              select 1 from public.exam_attempts a
              where a.assessment_id = assessment_questions.assessment_id
                and a.participant_id = (select auth.uid()) and a.status = 'in_progress')));
create policy assessment_options_select on public.assessment_options for select to authenticated
  using (exists (select 1 from public.assessment_questions q where q.id = question_id));
create policy exam_attempts_select on public.exam_attempts for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('assessment.record', organisation_id));
create policy exam_answers_select on public.exam_answers for select to authenticated
  using (exists (select 1 from public.exam_attempts a where a.id = attempt_id));

-- ------------------------------------------------------------- scoring
create or replace function private.finish_exam(p_attempt_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.exam_attempts; v_as public.assessments;
  v_raw numeric; v_total numeric; v_scaled numeric; v_res uuid;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if v_a.status <> 'in_progress' then return v_a; end if;
  select * into v_as from public.assessments where id = v_a.assessment_id;
  select coalesce(sum(q.marks), 0) into v_total
    from public.assessment_questions q where q.assessment_id = v_a.assessment_id and q.status = 'active';
  select coalesce(sum(q.marks), 0) into v_raw
    from public.exam_answers x
    join public.assessment_questions q on q.id = x.question_id and q.status = 'active'
    join public.assessment_options o on o.id = x.option_id and o.is_correct
   where x.attempt_id = p_attempt_id;
  v_scaled := case when v_total = 0 then 0 else round(v_raw / v_total * v_as.max_score, 2) end;
  update public.assessment_results set is_current = false
   where assessment_id = v_a.assessment_id and enrolment_id = v_a.enrolment_id and is_current;
  insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id, notes)
  values (v_a.assessment_id, v_a.enrolment_id, v_a.participant_id, v_a.organisation_id, v_scaled,
          case when v_scaled >= v_as.pass_mark then 'pass'::public.assessment_outcome else 'fail'::public.assessment_outcome end,
          v_a.participant_id, 'Auto-scored online exam: ' || v_raw::text || ' of ' || v_total::text || ' marks')
  returning id into v_res;
  update public.exam_attempts
     set status = 'submitted', submitted_at = least(now(), coalesce(expires_at, now())),
         raw_score = v_raw, total_marks = v_total, result_id = v_res
   where id = p_attempt_id returning * into v_a;
  perform private.notify(v_a.participant_id, 'assessment.recorded', 'Exam result: ' || v_as.title, null, '/participant/exams');
  return v_a;
end;
$$;
revoke execute on function private.finish_exam(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------- manager RPCs
create or replace function public.import_exam_questions(p_assessment_id uuid, p_questions jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_q jsonb; v_o jsonb; v_n integer := 0; v_qid uuid; v_m numeric; v_i integer;
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assessments where id = p_assessment_id) then
    raise exception 'Assessment not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.exam_attempts where assessment_id = p_assessment_id) then
    raise exception 'Questions cannot be replaced after an attempt exists' using errcode = '23514';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 500 then
    raise exception 'Provide between 1 and 500 questions' using errcode = '22023';
  end if;
  -- validate everything before changing anything
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    if char_length(btrim(coalesce(v_q ->> 'prompt', ''))) = 0 then
      raise exception 'Question % has no text', v_n using errcode = '22023';
    end if;
    if jsonb_typeof(v_q -> 'options') <> 'array' or jsonb_array_length(v_q -> 'options') not between 2 and 6 then
      raise exception 'Question % needs between 2 and 6 options', v_n using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(v_q -> 'options') o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
      raise exception 'Question % must have exactly one correct option', v_n using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_q -> 'options') o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
      raise exception 'Question % has an empty option', v_n using errcode = '22023';
    end if;
    v_m := coalesce((v_q ->> 'marks')::numeric, 1);
    if v_m <= 0 or v_m > 100 then
      raise exception 'Question % has invalid marks', v_n using errcode = '22023';
    end if;
  end loop;
  update public.assessment_questions set status = 'inactive' where assessment_id = p_assessment_id and status = 'active';
  v_n := 0;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    insert into public.assessment_questions (assessment_id, sequence, prompt, explanation, marks)
    values (p_assessment_id, v_n, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1))
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
  end loop;
  return v_n;
end;
$$;

create or replace function public.exam_answer_key(p_assessment_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_sequence smallint, option_text text, is_correct boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to read the answer key' using errcode = '42501';
  end if;
  return query
  select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.sequence, o.option_text, o.is_correct
  from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
  where q.assessment_id = p_assessment_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;

create or replace function public.void_exam_attempt(p_attempt_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if not private.has_permission('assessment.record', v_a.organisation_id) then
    raise exception 'Not authorised to void attempts' using errcode = '42501';
  end if;
  if v_a.participant_id = auth.uid() then
    raise exception 'You cannot void your own attempt' using errcode = '42501';
  end if;
  if v_a.status = 'voided' then raise exception 'Already voided' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  update public.exam_attempts set status = 'voided', voided_by = auth.uid(), voided_at = now(), void_reason = btrim(p_reason)
   where id = p_attempt_id;
  if v_a.result_id is not null then
    update public.assessment_results set is_current = false where id = v_a.result_id;
  end if;
  perform private.notify(v_a.participant_id, 'assessment.recorded', 'Your exam attempt was voided and can be retaken', btrim(p_reason), '/participant/exams');
end;
$$;

-- ------------------------------------------------------------- participant RPCs
create or replace function public.my_exams()
returns table (assessment_id uuid, title text, programme_name text, duration_minutes smallint, question_count integer,
               total_marks numeric, pass_mark numeric, max_score numeric, attempt_id uuid, attempt_status text,
               expires_at timestamptz, raw_score numeric, score numeric, outcome text)
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  for r in select t.id as aid from public.exam_attempts t
            where t.participant_id = auth.uid() and t.status = 'in_progress' and t.expires_at is not null and t.expires_at <= now() loop
    perform private.finish_exam(r.aid);
  end loop;
  return query
  select a.id, a.title::text, p.name::text, a.duration_minutes,
         (select count(*)::integer from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active'),
         (select coalesce(sum(q.marks), 0) from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active'),
         a.pass_mark, a.max_score, t.id, t.status::text, t.expires_at, t.raw_score, s.score, s.outcome::text
  from public.assessments a
  join public.programmes p on p.id = a.programme_id
  join public.enrolments e on e.programme_id = a.programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed')
  left join public.exam_attempts t on t.assessment_id = a.id and t.enrolment_id = e.id and t.status <> 'voided'
  left join public.assessment_results s on s.id = t.result_id
  where a.status = 'published'
    and exists (select 1 from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active')
  order by p.name, a.title;
end;
$$;

create or replace function public.start_exam(p_assessment_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_as public.assessments; v_e public.enrolments; v_a public.exam_attempts;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_as from public.assessments where id = p_assessment_id;
  if v_as.id is null or v_as.status <> 'published' then
    raise exception 'This exam is not available' using errcode = '23514';
  end if;
  select * into v_e from public.enrolments
   where participant_id = auth.uid() and programme_id = v_as.programme_id and status = 'active'
   order by requested_at desc limit 1;
  if v_e.id is null then
    raise exception 'You need an active enrolment in this programme to take the exam' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assessment_questions where assessment_id = p_assessment_id and status = 'active') then
    raise exception 'This assessment has no questions' using errcode = '23514';
  end if;
  select * into v_a from public.exam_attempts
   where assessment_id = p_assessment_id and enrolment_id = v_e.id and status <> 'voided' for update;
  if v_a.id is not null then
    if v_a.status = 'in_progress' and v_a.expires_at is not null and v_a.expires_at <= now() then
      return private.finish_exam(v_a.id);
    end if;
    return v_a;
  end if;
  insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, expires_at)
  values (p_assessment_id, v_e.id, auth.uid(), v_e.organisation_id,
          case when v_as.duration_minutes is null then null else now() + make_interval(mins => v_as.duration_minutes) end)
  returning * into v_a;
  return v_a;
end;
$$;

create or replace function public.save_exam_answer(p_attempt_id uuid, p_question_id uuid, p_option_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id and participant_id = auth.uid() for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if v_a.status <> 'in_progress' then return v_a; end if;
  if v_a.expires_at is not null and v_a.expires_at <= now() then
    return private.finish_exam(v_a.id);
  end if;
  if not exists (
    select 1 from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
    where q.id = p_question_id and q.assessment_id = v_a.assessment_id and q.status = 'active' and o.id = p_option_id
  ) then
    raise exception 'That answer does not belong to this exam' using errcode = '23514';
  end if;
  insert into public.exam_answers (attempt_id, question_id, option_id) values (p_attempt_id, p_question_id, p_option_id)
  on conflict (attempt_id, question_id) do update set option_id = excluded.option_id, answered_at = now();
  return v_a;
end;
$$;

create or replace function public.submit_exam(p_attempt_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.exam_attempts where id = p_attempt_id and participant_id = auth.uid()) then
    raise exception 'Attempt not found' using errcode = 'P0002';
  end if;
  return private.finish_exam(p_attempt_id);
end;
$$;

-- Correct answers are shown only for a SUBMITTED attempt, to its owner or to an assessor of the organisation.
create or replace function public.exam_review(p_attempt_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_id uuid, option_sequence smallint, option_text text, is_correct boolean, chosen boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts t where t.id = p_attempt_id;
  if v_a.id is null or v_a.status <> 'submitted'
     or not (v_a.participant_id = auth.uid() or private.has_permission('assessment.record', v_a.organisation_id)) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  return query
  select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct,
         coalesce(x.option_id = o.id, false)
  from public.assessment_questions q
  join public.assessment_options o on o.question_id = q.id
  left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
  where q.assessment_id = v_a.assessment_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.import_exam_questions(uuid, jsonb)', 'public.exam_answer_key(uuid)', 'public.void_exam_attempt(uuid, text)',
    'public.my_exams()', 'public.start_exam(uuid)', 'public.save_exam_answer(uuid, uuid, uuid)', 'public.submit_exam(uuid)',
    'public.exam_review(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
