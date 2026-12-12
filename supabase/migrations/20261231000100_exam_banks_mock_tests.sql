-- M08 chapter question banks, personalised final exams and mock tests — proposed design PD-08.4
-- (the Project Authority's instructions in chat; NOT an approved numbered decision).
--   * Questions are uploaded per CHAPTER of a programme and kept in a bank (added to, never replaced wholesale).
--   * A final exam can be a "drawn" exam: when a participant starts it, N questions (e.g. 100) are drawn at random from the
--     programme's chapter banks, spread evenly across chapters, so each participant gets a different paper. The drawn set
--     is fixed for the attempt and kept (exam_attempt_questions).
--   * Attempts are unlimited for a drawn exam until it is passed; the BEST score is the current result (a worse later
--     attempt never replaces a better one), so certification is never lost by trying again.
--   * Exams are open book: nothing here proctors or restricts the participant.
--   * Mock tests: a participant picks one or more chapters of one of their programmes and a number of questions; unlimited,
--     never recorded as an assessment result, answers shown after submitting.
create table public.exam_chapters (
  id           uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  sequence     smallint not null default 1 check (sequence >= 1),
  status       public.record_status not null default 'active',
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null
);
create unique index exam_chapters_title_uk on public.exam_chapters (programme_id, lower(btrim(title))) where status = 'active';
create index exam_chapters_programme_idx on public.exam_chapters (programme_id);
create index exam_chapters_created_by_idx on public.exam_chapters (created_by);
alter table public.exam_chapters enable row level security;
revoke all on public.exam_chapters from anon, authenticated;
grant select on public.exam_chapters to authenticated;
create policy exam_chapters_select on public.exam_chapters for select to authenticated
  using (private.has_permission('assessment.manage', null));
create trigger exam_chapters_audit after insert or update or delete on public.exam_chapters
  for each row execute function private.audit_row_change();

-- Bank questions are assessment_questions rows that belong to a chapter instead of one fixed assessment.
alter table public.assessment_questions alter column assessment_id drop not null;
alter table public.assessment_questions add column chapter_id uuid references public.exam_chapters (id) on delete restrict;
alter table public.assessment_questions add constraint assessment_questions_owner_ck
  check ((assessment_id is null) <> (chapter_id is null));
create unique index assessment_questions_chapter_seq_uk on public.assessment_questions (chapter_id, sequence)
  where status = 'active' and chapter_id is not null;
create index assessment_questions_chapter_idx on public.assessment_questions (chapter_id);

alter table public.assessments
  add column draw_count smallint check (draw_count is null or draw_count between 1 and 500);
grant insert (draw_count) on public.assessments to authenticated;
grant update (draw_count) on public.assessments to authenticated;

-- The questions drawn for one attempt (fixed for that attempt).
create table public.exam_attempt_questions (
  attempt_id  uuid not null references public.exam_attempts (id) on delete restrict,
  question_id uuid not null references public.assessment_questions (id) on delete restrict,
  position    smallint not null check (position >= 1),
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);
create index exam_attempt_questions_question_idx on public.exam_attempt_questions (question_id);
alter table public.exam_attempt_questions enable row level security;
revoke all on public.exam_attempt_questions from anon, authenticated;
grant select on public.exam_attempt_questions to authenticated;
create policy exam_attempt_questions_select on public.exam_attempt_questions for select to authenticated
  using (exists (select 1 from public.exam_attempts a where a.id = attempt_id));

-- A drawn exam can be attempted again; only one attempt may be IN PROGRESS at a time.
drop index public.exam_attempts_open_uk;
create unique index exam_attempts_in_progress_uk on public.exam_attempts (assessment_id, enrolment_id) where status = 'in_progress';

-- ------------------------------------------------------------- mock tests
create table public.mock_tests (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.profiles (id) on delete restrict,
  programme_id   uuid not null references public.programmes (id) on delete restrict,
  chapter_ids    uuid[] not null,
  question_count smallint not null check (question_count >= 1),
  status         public.exam_attempt_status not null default 'in_progress',
  started_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  raw_score      numeric(7, 2),
  total_marks    numeric(7, 2)
);
create index mock_tests_participant_idx on public.mock_tests (participant_id, started_at desc);
create index mock_tests_programme_idx on public.mock_tests (programme_id);
create table public.mock_test_questions (
  mock_id     uuid not null references public.mock_tests (id) on delete restrict,
  question_id uuid not null references public.assessment_questions (id) on delete restrict,
  position    smallint not null check (position >= 1),
  option_id   uuid references public.assessment_options (id) on delete restrict,
  primary key (mock_id, question_id),
  unique (mock_id, position)
);
create index mock_test_questions_question_idx on public.mock_test_questions (question_id);
create index mock_test_questions_option_idx on public.mock_test_questions (option_id);
alter table public.mock_tests enable row level security;
alter table public.mock_test_questions enable row level security;
revoke all on public.mock_tests, public.mock_test_questions from anon, authenticated;
grant select on public.mock_tests to authenticated;
create policy mock_tests_select on public.mock_tests for select to authenticated
  using (participant_id = (select auth.uid()));
-- mock_test_questions is reached only through the RPCs below (it holds the participant's chosen options).

-- ------------------------------------------------------------- drawing
create or replace function private.draw_questions(p_chapter_ids uuid[], p_count integer)
returns uuid[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids uuid[]; v_caps integer[]; v_alloc integer[]; v_k integer; v_rem integer; v_open integer;
  v_base integer; v_give integer; v_i integer; v_out uuid[] := '{}'; v_pick uuid[];
begin
  select array_agg(c.id order by c.id), array_agg(c.n order by c.id) into v_ids, v_caps
  from (select ch as id, (select count(*) from public.assessment_questions q where q.chapter_id = ch and q.status = 'active')::integer as n
        from (select distinct unnest(p_chapter_ids) as ch) d) c
  where c.n > 0;
  if v_ids is null then return '{}'; end if;
  v_k := array_length(v_ids, 1);
  v_alloc := array_fill(0, array[v_k]);
  v_rem := least(p_count, (select sum(x) from unnest(v_caps) x)::integer);
  while v_rem > 0 loop
    select count(*) into v_open from generate_subscripts(v_caps, 1) s where v_alloc[s] < v_caps[s];
    v_base := v_rem / v_open;
    if v_base >= 1 then
      for v_i in 1..v_k loop
        v_give := least(v_base, v_caps[v_i] - v_alloc[v_i]);
        if v_give > 0 then
          v_alloc[v_i] := v_alloc[v_i] + v_give;
          v_rem := v_rem - v_give;
        end if;
      end loop;
    else
      for v_i in select s from generate_subscripts(v_caps, 1) s where v_alloc[s] < v_caps[s] order by random() limit v_rem loop
        v_alloc[v_i] := v_alloc[v_i] + 1;
        v_rem := v_rem - 1;
      end loop;
    end if;
  end loop;
  for v_i in 1..v_k loop
    select array_agg(x.id) into v_pick
    from (select q.id from public.assessment_questions q where q.chapter_id = v_ids[v_i] and q.status = 'active'
          order by random() limit v_alloc[v_i]) x;
    v_out := v_out || coalesce(v_pick, '{}');
  end loop;
  select coalesce(array_agg(x order by random()), '{}') into v_out from unnest(v_out) x;
  return v_out;
end;
$$;
revoke execute on function private.draw_questions(uuid[], integer) from public, anon, authenticated;

-- ------------------------------------------------------------- manager RPCs (chapters and bank)
create or replace function public.create_exam_chapter(p_programme_id uuid, p_title text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_seq integer;
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme_id) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) = 0 then
    raise exception 'A chapter name is required' using errcode = '22023';
  end if;
  select coalesce(max(sequence), 0) + 1 into v_seq from public.exam_chapters where programme_id = p_programme_id;
  insert into public.exam_chapters (programme_id, title, sequence) values (p_programme_id, btrim(p_title), v_seq) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_exam_chapter(p_chapter_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  update public.exam_chapters set status = 'inactive' where id = p_chapter_id;
  if not found then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
end;
$$;

-- Adds questions to a chapter's bank. Existing questions are kept; a question whose text already exists in the chapter is skipped.
create or replace function public.import_chapter_questions(p_chapter_id uuid, p_questions jsonb)
returns table (added integer, skipped integer)
language plpgsql security definer set search_path = '' as $$
declare v_q jsonb; v_o jsonb; v_n integer := 0; v_add integer := 0; v_skip integer := 0; v_qid uuid; v_m numeric; v_i integer; v_seq integer;
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.exam_chapters where id = p_chapter_id and status = 'active') then
    raise exception 'Chapter not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 1000 then
    raise exception 'Provide between 1 and 1000 questions' using errcode = '22023';
  end if;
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
  select coalesce(max(sequence), 0) into v_seq from public.assessment_questions where chapter_id = p_chapter_id;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    if exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
               and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'))) then
      v_skip := v_skip + 1;
      continue;
    end if;
    v_seq := v_seq + 1;
    insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks)
    values (p_chapter_id, v_seq, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1))
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
    v_add := v_add + 1;
  end loop;
  return query select v_add, v_skip;
end;
$$;

-- Retire one bank question (never deleted). Past attempts keep what they were shown.
create or replace function public.retire_bank_question(p_question_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  update public.assessment_questions set status = 'inactive' where id = p_question_id and chapter_id is not null;
  if not found then raise exception 'Bank question not found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.bank_answer_key(p_chapter_id uuid)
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
  where q.chapter_id = p_chapter_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;

-- ------------------------------------------------------------- scoring (now aware of drawn papers)
create or replace function private.finish_exam(p_attempt_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare
  v_a public.exam_attempts; v_as public.assessments;
  v_raw numeric; v_total numeric; v_scaled numeric; v_res uuid; v_drawn boolean; v_best numeric; v_make_current boolean := true;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if v_a.status <> 'in_progress' then return v_a; end if;
  select * into v_as from public.assessments where id = v_a.assessment_id;
  v_drawn := exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id);
  if v_drawn then
    select coalesce(sum(q.marks), 0) into v_total
      from public.exam_attempt_questions s join public.assessment_questions q on q.id = s.question_id where s.attempt_id = p_attempt_id;
    select coalesce(sum(q.marks), 0) into v_raw
      from public.exam_answers x
      join public.exam_attempt_questions s on s.attempt_id = x.attempt_id and s.question_id = x.question_id
      join public.assessment_questions q on q.id = x.question_id
      join public.assessment_options o on o.id = x.option_id and o.is_correct
     where x.attempt_id = p_attempt_id;
  else
    select coalesce(sum(q.marks), 0) into v_total
      from public.assessment_questions q where q.assessment_id = v_a.assessment_id and q.status = 'active';
    select coalesce(sum(q.marks), 0) into v_raw
      from public.exam_answers x
      join public.assessment_questions q on q.id = x.question_id and q.status = 'active'
      join public.assessment_options o on o.id = x.option_id and o.is_correct
     where x.attempt_id = p_attempt_id;
  end if;
  v_scaled := case when v_total = 0 then 0 else round(v_raw / v_total * v_as.max_score, 2) end;
  if v_as.draw_count is not null then
    -- unlimited attempts: the BEST score stays current
    select score into v_best from public.assessment_results
     where assessment_id = v_a.assessment_id and enrolment_id = v_a.enrolment_id and is_current;
    v_make_current := v_best is null or v_scaled >= v_best;
  end if;
  if v_make_current then
    update public.assessment_results set is_current = false
     where assessment_id = v_a.assessment_id and enrolment_id = v_a.enrolment_id and is_current;
  end if;
  insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id, notes, is_current)
  values (v_a.assessment_id, v_a.enrolment_id, v_a.participant_id, v_a.organisation_id, v_scaled,
          case when v_scaled >= v_as.pass_mark then 'pass'::public.assessment_outcome else 'fail'::public.assessment_outcome end,
          v_a.participant_id, 'Auto-scored online exam: ' || v_raw::text || ' of ' || v_total::text || ' marks', v_make_current)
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

-- ------------------------------------------------------------- participant RPCs (exams)
drop function public.my_exams();
create or replace function public.my_exams()
returns table (assessment_id uuid, title text, programme_name text, duration_minutes smallint, question_count integer,
               total_marks numeric, pass_mark numeric, max_score numeric, attempt_id uuid, attempt_status text,
               expires_at timestamptz, raw_score numeric, score numeric, outcome text, is_drawn boolean,
               best_score numeric, best_outcome text, attempts integer)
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
         case when a.draw_count is not null then a.draw_count::integer
              else (select count(*)::integer from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active') end,
         case when a.draw_count is not null then a.draw_count::numeric
              else (select coalesce(sum(q.marks), 0) from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active') end,
         a.pass_mark, a.max_score, t.id, t.status::text, t.expires_at, t.raw_score, s.score, s.outcome::text,
         (a.draw_count is not null), b.score, b.outcome::text,
         (select count(*)::integer from public.exam_attempts z where z.assessment_id = a.id and z.enrolment_id = e.id and z.status = 'submitted')
  from public.assessments a
  join public.programmes p on p.id = a.programme_id
  join public.enrolments e on e.programme_id = a.programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed')
  left join lateral (select * from public.exam_attempts z where z.assessment_id = a.id and z.enrolment_id = e.id and z.status <> 'voided'
                     order by z.started_at desc limit 1) t on true
  left join public.assessment_results s on s.id = t.result_id
  left join public.assessment_results b on b.assessment_id = a.id and b.enrolment_id = e.id and b.is_current
  where a.status = 'published'
    and (case when a.draw_count is not null
              then (select count(*) from public.assessment_questions q join public.exam_chapters c on c.id = q.chapter_id
                    where c.programme_id = a.programme_id and c.status = 'active' and q.status = 'active') >= a.draw_count
              else exists (select 1 from public.assessment_questions q where q.assessment_id = a.id and q.status = 'active') end)
  order by p.name, a.title;
end;
$$;

create or replace function public.start_exam(p_assessment_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_as public.assessments; v_e public.enrolments; v_a public.exam_attempts; v_ids uuid[]; v_chapters uuid[]; v_i integer;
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
  if v_as.draw_count is null then
    -- fixed paper: one attempt; a retake needs an assessor to void it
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
  end if;
  -- drawn paper: resume an open attempt, otherwise start a new one (unlimited until passed)
  select * into v_a from public.exam_attempts
   where assessment_id = p_assessment_id and enrolment_id = v_e.id and status = 'in_progress' for update;
  if v_a.id is not null then
    if v_a.expires_at is not null and v_a.expires_at <= now() then
      perform private.finish_exam(v_a.id);
    else
      return v_a;
    end if;
  end if;
  if exists (select 1 from public.assessment_results where assessment_id = p_assessment_id and enrolment_id = v_e.id
             and is_current and outcome = 'pass') then
    raise exception 'You have already passed this exam' using errcode = '23514';
  end if;
  select array_agg(c.id) into v_chapters from public.exam_chapters c where c.programme_id = v_as.programme_id and c.status = 'active';
  v_ids := private.draw_questions(coalesce(v_chapters, '{}'), v_as.draw_count);
  if coalesce(array_length(v_ids, 1), 0) < v_as.draw_count then
    raise exception 'The question bank has fewer than % questions', v_as.draw_count using errcode = '23514';
  end if;
  insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, expires_at)
  values (p_assessment_id, v_e.id, auth.uid(), v_e.organisation_id,
          case when v_as.duration_minutes is null then null else now() + make_interval(mins => v_as.duration_minutes) end)
  returning * into v_a;
  for v_i in 1..array_length(v_ids, 1) loop
    insert into public.exam_attempt_questions (attempt_id, question_id, position) values (v_a.id, v_ids[v_i], v_i);
  end loop;
  return v_a;
end;
$$;

create or replace function public.save_exam_answer(p_attempt_id uuid, p_question_id uuid, p_option_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_a public.exam_attempts; v_drawn boolean;
begin
  select * into v_a from public.exam_attempts where id = p_attempt_id and participant_id = auth.uid() for update;
  if v_a.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if v_a.status <> 'in_progress' then return v_a; end if;
  if v_a.expires_at is not null and v_a.expires_at <= now() then
    return private.finish_exam(v_a.id);
  end if;
  v_drawn := exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id);
  if not exists (
    select 1 from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
    where q.id = p_question_id and o.id = p_option_id
      and (case when v_drawn
                then exists (select 1 from public.exam_attempt_questions s where s.attempt_id = p_attempt_id and s.question_id = q.id)
                else q.assessment_id = v_a.assessment_id and q.status = 'active' end)
  ) then
    raise exception 'That answer does not belong to this exam' using errcode = '23514';
  end if;
  insert into public.exam_answers (attempt_id, question_id, option_id) values (p_attempt_id, p_question_id, p_option_id)
  on conflict (attempt_id, question_id) do update set option_id = excluded.option_id, answered_at = now();
  return v_a;
end;
$$;

-- The paper of an IN-PROGRESS attempt (no answer key): the attempt's own drawn questions, or the fixed paper.
create or replace function public.exam_paper(p_attempt_id uuid)
returns table (question_id uuid, question_position smallint, prompt text, marks numeric,
               option_id uuid, option_sequence smallint, option_text text)
language plpgsql stable security definer set search_path = '' as $$
declare v_a public.exam_attempts;
begin
  select * into v_a from public.exam_attempts t where t.id = p_attempt_id and t.participant_id = auth.uid();
  if v_a.id is null or v_a.status <> 'in_progress' then
    raise exception 'Not available' using errcode = '42501';
  end if;
  if exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id) then
    return query
    select q.id, s.position, q.prompt, q.marks, o.id, o.sequence, o.option_text
    from public.exam_attempt_questions s
    join public.assessment_questions q on q.id = s.question_id
    join public.assessment_options o on o.question_id = q.id
    where s.attempt_id = p_attempt_id order by s.position, o.sequence;
  else
    return query
    select q.id, q.sequence, q.prompt, q.marks, o.id, o.sequence, o.option_text
    from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
    where q.assessment_id = v_a.assessment_id and q.status = 'active' order by q.sequence, o.sequence;
  end if;
end;
$$;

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
  if exists (select 1 from public.exam_attempt_questions where attempt_id = p_attempt_id) then
    return query
    select q.id, s.position, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct,
           coalesce(x.option_id = o.id, false)
    from public.exam_attempt_questions s
    join public.assessment_questions q on q.id = s.question_id
    join public.assessment_options o on o.question_id = q.id
    left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
    where s.attempt_id = p_attempt_id order by s.position, o.sequence;
  else
    return query
    select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct,
           coalesce(x.option_id = o.id, false)
    from public.assessment_questions q
    join public.assessment_options o on o.question_id = q.id
    left join public.exam_answers x on x.attempt_id = p_attempt_id and x.question_id = q.id
    where q.assessment_id = v_a.assessment_id and q.status = 'active'
    order by q.sequence, o.sequence;
  end if;
end;
$$;

-- ------------------------------------------------------------- participant RPCs (mock tests)
create or replace function public.mock_chapters()
returns table (chapter_id uuid, programme_id uuid, programme_name text, chapter_title text, question_count integer)
language sql stable security definer set search_path = '' as $$
  select c.id, c.programme_id, p.name::text, c.title,
         (select count(*)::integer from public.assessment_questions q where q.chapter_id = c.id and q.status = 'active')
  from public.exam_chapters c
  join public.programmes p on p.id = c.programme_id
  where c.status = 'active' and auth.uid() is not null
    and exists (select 1 from public.enrolments e where e.programme_id = c.programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed'))
  order by p.name, c.sequence;
$$;

create or replace function public.start_mock_test(p_chapter_ids uuid[], p_count integer)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_n integer; v_ids uuid[]; v_id uuid; v_i integer; v_chapters uuid[];
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_chapters from unnest(coalesce(p_chapter_ids, '{}')) x;
  if coalesce(array_length(v_chapters, 1), 0) = 0 then
    raise exception 'Choose at least one chapter' using errcode = '22023';
  end if;
  if p_count is null or p_count not between 1 and 200 then
    raise exception 'Choose between 1 and 200 questions' using errcode = '22023';
  end if;
  if (select count(distinct c.programme_id) from public.exam_chapters c where c.id = any (v_chapters) and c.status = 'active') <> 1
     or (select count(*) from public.exam_chapters c where c.id = any (v_chapters) and c.status = 'active') <> array_length(v_chapters, 1) then
    raise exception 'Choose active chapters of one programme' using errcode = '23514';
  end if;
  select c.programme_id into v_prog from public.exam_chapters c where c.id = v_chapters[1];
  if not exists (select 1 from public.enrolments e where e.programme_id = v_prog and e.participant_id = auth.uid() and e.status in ('active', 'completed')) then
    raise exception 'You need an enrolment in this programme' using errcode = '42501';
  end if;
  v_ids := private.draw_questions(v_chapters, p_count);
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then raise exception 'These chapters have no questions yet' using errcode = '23514'; end if;
  insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count)
  values (auth.uid(), v_prog, v_chapters, v_n) returning id into v_id;
  for v_i in 1..v_n loop
    insert into public.mock_test_questions (mock_id, question_id, position) values (v_id, v_ids[v_i], v_i);
  end loop;
  return v_id;
end;
$$;

create or replace function public.mock_paper(p_mock_id uuid)
returns table (question_id uuid, question_position smallint, prompt text, marks numeric,
               option_id uuid, option_sequence smallint, option_text text, chosen_option_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'in_progress') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  return query
  select q.id, s.position, q.prompt, q.marks, o.id, o.sequence, o.option_text, s.option_id
  from public.mock_test_questions s
  join public.assessment_questions q on q.id = s.question_id
  join public.assessment_options o on o.question_id = q.id
  where s.mock_id = p_mock_id order by s.position, o.sequence;
end;
$$;

create or replace function public.save_mock_answer(p_mock_id uuid, p_question_id uuid, p_option_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'in_progress') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  if not exists (select 1 from public.assessment_options o where o.id = p_option_id and o.question_id = p_question_id) then
    raise exception 'That answer does not belong to this question' using errcode = '23514';
  end if;
  update public.mock_test_questions set option_id = p_option_id where mock_id = p_mock_id and question_id = p_question_id;
  if not found then raise exception 'That question is not in this mock test' using errcode = '23514'; end if;
end;
$$;

create or replace function public.submit_mock_test(p_mock_id uuid)
returns table (raw_score numeric, total_marks numeric)
language plpgsql security definer set search_path = '' as $$
declare v_raw numeric; v_total numeric;
begin
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'in_progress') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  select coalesce(sum(q.marks), 0), coalesce(sum(q.marks) filter (where o.is_correct), 0) into v_total, v_raw
  from public.mock_test_questions s
  join public.assessment_questions q on q.id = s.question_id
  left join public.assessment_options o on o.id = s.option_id
  where s.mock_id = p_mock_id;
  update public.mock_tests set status = 'submitted', submitted_at = now(), raw_score = v_raw, total_marks = v_total where id = p_mock_id;
  return query select v_raw, v_total;
end;
$$;

create or replace function public.mock_review(p_mock_id uuid)
returns table (question_id uuid, question_position smallint, prompt text, explanation text, marks numeric,
               option_id uuid, option_sequence smallint, option_text text, is_correct boolean, chosen boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mock_tests m where m.id = p_mock_id and m.participant_id = auth.uid() and m.status = 'submitted') then
    raise exception 'Not available' using errcode = '42501';
  end if;
  return query
  select q.id, s.position, q.prompt, q.explanation, q.marks, o.id, o.sequence, o.option_text, o.is_correct, (s.option_id = o.id)
  from public.mock_test_questions s
  join public.assessment_questions q on q.id = s.question_id
  join public.assessment_options o on o.question_id = q.id
  where s.mock_id = p_mock_id order by s.position, o.sequence;
end;
$$;

create or replace function public.my_mock_tests()
returns table (id uuid, programme_name text, chapter_titles text[], question_count smallint, status text,
               started_at timestamptz, submitted_at timestamptz, raw_score numeric, total_marks numeric)
language sql stable security definer set search_path = '' as $$
  select m.id, p.name::text,
         (select array_agg(c.title order by c.sequence) from public.exam_chapters c where c.id = any (m.chapter_ids)),
         m.question_count, m.status::text, m.started_at, m.submitted_at, m.raw_score, m.total_marks
  from public.mock_tests m join public.programmes p on p.id = m.programme_id
  where m.participant_id = auth.uid() order by m.started_at desc limit 100;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.create_exam_chapter(uuid, text)', 'public.retire_exam_chapter(uuid)', 'public.import_chapter_questions(uuid, jsonb)',
    'public.retire_bank_question(uuid)', 'public.bank_answer_key(uuid)', 'public.my_exams()', 'public.start_exam(uuid)',
    'public.save_exam_answer(uuid, uuid, uuid)', 'public.exam_paper(uuid)', 'public.exam_review(uuid)', 'public.mock_chapters()',
    'public.start_mock_test(uuid[], integer)', 'public.mock_paper(uuid)', 'public.save_mock_answer(uuid, uuid, uuid)',
    'public.submit_mock_test(uuid)', 'public.mock_review(uuid)', 'public.my_mock_tests()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
