-- Question levels (Basic, Intermediate, Hard). Requested by the Project Authority on 19 Dec 2026 (proposed design, not an approved numbered decision):
--   * every bank question has a level; questions that already exist, and uploads with no level, are Intermediate;
--   * a MOCK TEST draws only Basic and Intermediate questions (also "practice my mistakes");
--   * the FINAL EXAM draws mostly Hard and Intermediate: about 50% Hard, 40% Intermediate, 10% Basic. When the bank has too few of a
--     level, the gap is filled from the others in the order Hard, Intermediate, Basic, so the paper is always the full size;
--   * uploading a file again does not duplicate questions, but a level given in the file is applied to the existing question.
-- Students never see the level (the column is not readable by the browser; only the answer key RPC and the counts RPC return it).

create type public.question_level as enum ('basic', 'intermediate', 'hard');
alter table public.assessment_questions add column level public.question_level not null default 'intermediate';
create index assessment_questions_chapter_level_idx on public.assessment_questions (chapter_id, level) where status = 'active';

-- drawing: optionally limited to some levels
drop function private.draw_questions(uuid[], integer, uuid[]);
create or replace function private.draw_questions(p_chapter_ids uuid[], p_count integer, p_avoid uuid[] default '{}', p_levels text[] default '{basic,intermediate,hard}')
returns uuid[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids uuid[]; v_caps integer[]; v_alloc integer[]; v_k integer; v_rem integer; v_open integer;
  v_base integer; v_give integer; v_i integer; v_out uuid[] := '{}'; v_pick uuid[];
begin
  select array_agg(c.id order by c.id), array_agg(c.n order by c.id) into v_ids, v_caps
  from (select ch as id, (select count(*) from public.assessment_questions q where q.chapter_id = ch and q.status = 'active' and q.level::text = any (p_levels))::integer as n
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
    from (select q.id from public.assessment_questions q where q.chapter_id = v_ids[v_i] and q.status = 'active' and q.level::text = any (p_levels)
          order by (q.id = any (p_avoid)), random() limit v_alloc[v_i]) x;
    v_out := v_out || coalesce(v_pick, '{}');
  end loop;
  select coalesce(array_agg(x order by random()), '{}') into v_out from unnest(v_out) x;
  return v_out;
end;
$$;
revoke execute on function private.draw_questions(uuid[], integer, uuid[], text[]) from public, anon, authenticated;

-- final exam paper: about 50% Hard, 40% Intermediate, 10% Basic, filled from the other levels when the bank is short of one
create or replace function private.draw_final_questions(p_chapter_ids uuid[], p_count integer, p_avoid uuid[] default '{}')
returns uuid[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_av integer[];                     -- available: hard, intermediate, basic
  v_h integer; v_n integer; v_b integer;
  v_al integer[];                     -- allocated
  v_t integer[];                      -- target
  v_rem integer; v_give integer; v_i integer; v_out uuid[] := '{}'; v_names text[] := array['hard', 'intermediate', 'basic'];
begin
  select count(*) filter (where q.level = 'hard')::integer, count(*) filter (where q.level = 'intermediate')::integer, count(*) filter (where q.level = 'basic')::integer
    into v_h, v_n, v_b
    from public.assessment_questions q where q.chapter_id = any (p_chapter_ids) and q.status = 'active';
  v_av := array[coalesce(v_h, 0), coalesce(v_n, 0), coalesce(v_b, 0)];
  v_t := array[round(p_count * 0.5)::integer, round(p_count * 0.4)::integer, 0];
  v_t[3] := greatest(p_count - v_t[1] - v_t[2], 0);
  v_al := array[least(v_t[1], v_av[1]), least(v_t[2], v_av[2]), least(v_t[3], v_av[3])];
  v_rem := p_count - v_al[1] - v_al[2] - v_al[3];
  for v_i in 1..3 loop
    v_give := least(v_rem, v_av[v_i] - v_al[v_i]);
    if v_give > 0 then v_al[v_i] := v_al[v_i] + v_give; v_rem := v_rem - v_give; end if;
  end loop;
  for v_i in 1..3 loop
    if v_al[v_i] > 0 then
      v_out := v_out || private.draw_questions(p_chapter_ids, v_al[v_i], p_avoid, array[v_names[v_i]]);
    end if;
  end loop;
  select coalesce(array_agg(x order by random()), '{}') into v_out from unnest(v_out) x;
  return v_out;
end;
$$;
revoke execute on function private.draw_final_questions(uuid[], integer, uuid[]) from public, anon, authenticated;

-- mock test, practice-my-mistakes and final exam use the new draws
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
  v_ids := private.draw_questions(v_chapters, p_count, '{}', array['basic', 'intermediate']);
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then raise exception 'These chapters have no Basic or Intermediate questions yet' using errcode = '23514'; end if;
  insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count)
  values (auth.uid(), v_prog, v_chapters, v_n) returning id into v_id;
  for v_i in 1..v_n loop
    insert into public.mock_test_questions (mock_id, question_id, position) values (v_id, v_ids[v_i], v_i);
  end loop;
  return v_id;
end;
$$;

create or replace function public.start_mock_test_from_mistakes(p_chapter_ids uuid[], p_count integer)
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
  select coalesce(array_agg(question_id), '{}') into v_ids from (
    select l.question_id
      from (
        select distinct on (z.question_id) z.question_id, z.correct
          from (
            select s.question_id, m.submitted_at as at, coalesce(o.is_correct, false) as correct
              from public.mock_test_questions s
              join public.mock_tests m on m.id = s.mock_id and m.participant_id = auth.uid() and m.status = 'submitted'
              left join public.assessment_options o on o.id = s.option_id
             where s.option_id is not null
            union all
            select x.question_id, a.submitted_at, coalesce(o.is_correct, false)
              from public.exam_answers x
              join public.exam_attempts a on a.id = x.attempt_id and a.participant_id = auth.uid() and a.status = 'submitted'
              left join public.assessment_options o on o.id = x.option_id
             where x.option_id is not null
          ) z
         where z.at is not null
         order by z.question_id, z.at desc
      ) l
      join public.assessment_questions q on q.id = l.question_id and q.status = 'active' and q.chapter_id = any (v_chapters) and q.level <> 'hard'
     where not l.correct
     order by random()
     limit p_count
  ) pick;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then raise exception 'No mistakes recorded yet in these chapters' using errcode = '23514'; end if;
  insert into public.mock_tests (participant_id, programme_id, chapter_ids, question_count)
  values (auth.uid(), v_prog, v_chapters, v_n) returning id into v_id;
  for v_i in 1..v_n loop
    insert into public.mock_test_questions (mock_id, question_id, position) values (v_id, v_ids[v_i], v_i);
  end loop;
  return v_id;
end;
$$;

create or replace function public.start_exam(p_assessment_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_avoid uuid[]; v_as public.assessments; v_e public.enrolments; v_a public.exam_attempts; v_ids uuid[]; v_chapters uuid[]; v_i integer; v_used integer; v_last timestamptz;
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
  -- drawn paper: resume an open attempt, otherwise start a new one (a limited number of attempts, with a gap between them)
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
  -- Attempt limit and gap (PD-08.9). Counted per person, not per enrolment, so enrolling again does not give new attempts.
  select count(*), max(coalesce(x.submitted_at, x.started_at)) into v_used, v_last
    from public.exam_attempts x
   where x.assessment_id = p_assessment_id and x.participant_id = auth.uid() and x.status <> 'voided';
  if v_used >= v_as.max_attempts then
    raise exception 'You have used all % attempts for this exam', v_as.max_attempts using errcode = '23514';
  end if;
  if v_last is not null and now() < v_last + make_interval(days => v_as.attempt_gap_days) then
    raise exception 'Your next attempt opens on % UTC',
      to_char((v_last + make_interval(days => v_as.attempt_gap_days)) at time zone 'UTC', 'DD Mon YYYY HH24:MI') using errcode = '23514';
  end if;
  select array_agg(c.id) into v_chapters from public.exam_chapters c where c.programme_id = v_as.programme_id and c.status = 'active';
  -- a new attempt avoids every question this participant has already been shown in this exam, as far as the bank allows
  select coalesce(array_agg(distinct s.question_id), '{}') into v_avoid
    from public.exam_attempt_questions s join public.exam_attempts z on z.id = s.attempt_id
   where z.assessment_id = p_assessment_id and z.enrolment_id = v_e.id;
  v_ids := private.draw_final_questions(coalesce(v_chapters, '{}'), v_as.draw_count, v_avoid);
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

revoke execute on function public.start_exam(uuid), public.start_mock_test(uuid[], integer), public.start_mock_test_from_mistakes(uuid[], integer) from public, anon;
grant execute on function public.start_exam(uuid), public.start_mock_test(uuid[], integer), public.start_mock_test_from_mistakes(uuid[], integer) to authenticated;

-- upload: reads a level; a question that is already there gets the level from the file
drop function public.import_chapter_questions(uuid, jsonb);
create or replace function public.import_chapter_questions(p_chapter_id uuid, p_questions jsonb)
returns table (added integer, skipped integer, updated integer)
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_q jsonb; v_o jsonb; v_n integer := 0; v_add integer := 0; v_skip integer := 0; v_upd integer := 0; v_lvl text; v_qid uuid; v_m numeric; v_i integer; v_seq integer;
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
    v_lvl := lower(btrim(coalesce(v_q ->> 'level', '')));
    if v_lvl not in ('', 'basic', 'intermediate', 'hard') then
      raise exception 'Question % has level "%": use Basic, Intermediate or Hard', v_n, v_q ->> 'level' using errcode = '22023';
    end if;
    v_m := coalesce((v_q ->> 'marks')::numeric, 1);
    if v_m <= 0 or v_m > 100 then
      raise exception 'Question % has invalid marks', v_n using errcode = '22023';
    end if;
  end loop;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id;
  select coalesce(max(sequence), 0) into v_seq from public.assessment_questions where chapter_id = p_chapter_id;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_lvl := lower(btrim(coalesce(v_q ->> 'level', '')));
    if exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
               and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'))) then
      -- already in the chapter: it is not added again, but a level given in the file is applied to it
      if v_lvl <> '' and exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
                                 and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt')) and x.level::text <> v_lvl) then
        update public.assessment_questions x set level = v_lvl::public.question_level
         where x.chapter_id = p_chapter_id and x.status = 'active' and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'));
        v_upd := v_upd + 1;
      else
        v_skip := v_skip + 1;
      end if;
      continue;
    end if;
    v_seq := v_seq + 1;
    insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks, level)
    values (p_chapter_id, v_seq, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1),
            coalesce(nullif(v_lvl, ''), 'intermediate')::public.question_level)
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
    v_add := v_add + 1;
  end loop;
  if v_add > 0 then perform private.ensure_final_exam(v_prog); end if;
  return query select v_add, v_skip, v_upd;
end;
$$;
revoke execute on function public.import_chapter_questions(uuid, jsonb) from public, anon;
grant execute on function public.import_chapter_questions(uuid, jsonb) to authenticated;

-- the answer key lists each question's level
drop function public.bank_answer_key(uuid);
create or replace function public.bank_answer_key(p_chapter_id uuid)
returns table (question_id uuid, question_sequence smallint, prompt text, explanation text, marks numeric,
               option_sequence smallint, option_text text, is_correct boolean, level text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to read the answer key' using errcode = '42501';
  end if;
  return query
  select q.id, q.sequence, q.prompt, q.explanation, q.marks, o.sequence, o.option_text, o.is_correct, q.level::text
  from public.assessment_questions q join public.assessment_options o on o.question_id = q.id
  where q.chapter_id = p_chapter_id and q.status = 'active'
  order by q.sequence, o.sequence;
end;
$$;
revoke execute on function public.bank_answer_key(uuid) from public, anon;
grant execute on function public.bank_answer_key(uuid) to authenticated;

-- how many questions of each level every chapter of a programme has
create or replace function public.bank_level_counts(p_programme uuid)
returns table (chapter_id uuid, level text, n integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to read the question bank' using errcode = '42501';
  end if;
  return query
  select q.chapter_id, q.level::text, count(*)::integer
  from public.assessment_questions q join public.exam_chapters c on c.id = q.chapter_id
  where c.programme_id = p_programme and q.status = 'active'
  group by q.chapter_id, q.level;
end;
$$;
revoke execute on function public.bank_level_counts(uuid) from public, anon;
grant execute on function public.bank_level_counts(uuid) to authenticated;

-- students see only the questions a mock test can use (Basic and Intermediate)
create or replace function public.mock_chapters()
returns table (chapter_id uuid, programme_id uuid, programme_name text, chapter_title text, question_count integer)
language sql stable security definer set search_path = '' as $$
  select c.id, c.programme_id, p.name::text, c.title,
         (select count(*)::integer from public.assessment_questions q where q.chapter_id = c.id and q.status = 'active' and q.level <> 'hard')
  from public.exam_chapters c
  join public.programmes p on p.id = c.programme_id
  where c.status = 'active' and auth.uid() is not null
    and exists (select 1 from public.enrolments e where e.programme_id = c.programme_id and e.participant_id = auth.uid() and e.status in ('active', 'completed'))
  order by p.name, c.sequence;
$$;
